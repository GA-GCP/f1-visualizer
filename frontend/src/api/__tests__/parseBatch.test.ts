import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import * as z from 'zod/mini';
import { parsePacketBatch } from '../parseBatch';
import { locationPacketSchema, telemetryPacketSchema } from '../schemas';

/**
 * Property-based tests for the parser every STOMP message body passes through.
 *
 * The bodies come off the wire, so the hook tests cover the shapes the backend
 * sends today. These generate the shapes it could send — any string, any JSON,
 * valid packets mixed with broken ones, packets carrying extra fields — and
 * check the guarantees the hooks rely on: a malformed body costs a SyntaxError
 * that the hook catches and nothing worse, every entry is either returned or
 * reported, and what is returned is only ever schema-valid packets.
 */

/** JSON has no NaN or Infinity, so generate only numbers it can carry. */
const wireNumber = fc.double({ noNaN: true, noDefaultInfinity: true });

const telemetryPacket = fc.record({
    session_key: wireNumber,
    meeting_key: wireNumber,
    date: fc.string(),
    driver_number: wireNumber,
    speed: wireNumber,
    rpm: wireNumber,
    gear: wireNumber,
    throttle: wireNumber,
    brake: wireNumber,
    drs: wireNumber,
});

const locationPacket = fc.record({
    session_key: wireNumber,
    meeting_key: wireNumber,
    date: fc.string(),
    driver_number: wireNumber,
    x: wireNumber,
    y: wireNumber,
    z: wireNumber,
});

/** A value no packet field accepts: every field is a number or a string. */
const wrongType = fc.oneof(
    fc.constant(null),
    fc.boolean(),
    fc.array(fc.jsonValue(), { maxLength: 3 }),
    fc.dictionary(fc.string(), fc.jsonValue(), { maxKeys: 3 }),
);

/** A JSON value that cannot be a packet, because it is not an object. */
const notAnObject = fc.oneof(
    fc.constant(null),
    fc.boolean(),
    wireNumber,
    fc.string(),
    fc.array(fc.jsonValue(), { maxLength: 3 }),
);

/** What the hook receives once the value has been through JSON on the wire. */
const roundTrip = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const attempt = <T>(run: () => T): { ok: true; value: T } | { ok: false; error: unknown } => {
    try {
        return { ok: true, value: run() };
    } catch (error) {
        return { ok: false, error };
    }
};

function describePacketBatch<T extends Record<string, unknown>>(
    topic: string,
    schema: z.ZodMiniType<T>,
    packet: fc.Arbitrary<T>,
) {
    /** A valid packet with one field removed or given a value of the wrong type. */
    const brokenPacket = packet.chain((valid) =>
        fc
            .tuple(fc.constantFrom(...Object.keys(valid)), fc.option(wrongType, { nil: undefined }))
            .map(([field, value]) => {
                const broken: Record<string, unknown> = { ...valid };
                if (value === undefined) {
                    delete broken[field];
                } else {
                    broken[field] = value;
                }
                return broken;
            }),
    );

    describe(`parsePacketBatch on ${topic} packets`, () => {
        it('returns only schema-valid packets or throws a SyntaxError, whatever the body', async () => {
            await fc.assert(
                fc.property(fc.oneof(fc.string(), fc.json()), (body) => {
                    const result = attempt(() => parsePacketBatch(schema, body, () => {}));
                    const packets = result.ok ? result.value : [];

                    expect(result.ok || result.error instanceof SyntaxError).toBe(true);
                    expect(packets.every((p) => z.safeParse(schema, p).success)).toBe(true);
                }),
            );
        });

        it('returns or reports every entry of a batch', async () => {
            await fc.assert(
                fc.property(fc.array(fc.jsonValue()), (entries) => {
                    const onInvalid = vi.fn();
                    const packets = parsePacketBatch(schema, JSON.stringify(entries), onInvalid);

                    expect(packets.length + onInvalid.mock.calls.length).toBe(entries.length);
                }),
            );
        });

        it('returns exactly the valid packets, in order, whatever is mixed in with them', async () => {
            const entry = fc.oneof(
                packet.map((value) => ({ valid: true, value })),
                brokenPacket.map((value) => ({ valid: false, value })),
                notAnObject.map((value) => ({ valid: false, value })),
            );

            await fc.assert(
                fc.property(fc.array(entry, { maxLength: 30 }), (entries) => {
                    const onInvalid = vi.fn();
                    const body = JSON.stringify(entries.map((e) => e.value));

                    const packets = parsePacketBatch(schema, body, onInvalid);

                    const valid = entries.filter((e) => e.valid).map((e) => roundTrip(e.value));
                    expect(packets).toEqual(valid);
                    expect(onInvalid).toHaveBeenCalledTimes(entries.length - valid.length);
                }),
            );
        });

        it('accepts a bare packet as a batch of one', async () => {
            await fc.assert(
                fc.property(packet, (value) => {
                    expect(parsePacketBatch(schema, JSON.stringify(value), () => {})).toEqual([
                        roundTrip(value),
                    ]);
                }),
            );
        });

        it('keeps only the fields the schema declares', async () => {
            await fc.assert(
                fc.property(
                    packet,
                    fc.dictionary(fc.string(), fc.jsonValue(), { maxKeys: 5 }),
                    (value, extra) => {
                        const body = JSON.stringify([{ ...extra, ...value }]);

                        const [parsed] = parsePacketBatch(schema, body, () => {});

                        expect(Object.keys(parsed).sort()).toEqual(Object.keys(value).sort());
                        expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
                    },
                ),
            );
        });
    });
}

describePacketBatch('telemetry', telemetryPacketSchema, telemetryPacket);
describePacketBatch('location', locationPacketSchema, locationPacket);
