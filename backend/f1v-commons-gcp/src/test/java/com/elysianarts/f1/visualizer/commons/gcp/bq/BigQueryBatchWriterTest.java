package com.elysianarts.f1.visualizer.commons.gcp.bq;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.google.cloud.bigquery.BigQuery;
import com.google.cloud.bigquery.BigQueryError;
import com.google.cloud.bigquery.Job;
import com.google.cloud.bigquery.JobStatistics;
import com.google.cloud.bigquery.JobStatus;
import com.google.cloud.bigquery.TableDataWriteChannel;
import com.google.cloud.bigquery.WriteChannelConfiguration;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class BigQueryBatchWriterTest {

    private static final String DATASET = "f1_dataset";
    private static final String TABLE = "laps";

    @Mock private BigQuery bigQuery;
    @Mock private TableDataWriteChannel channel;
    @Mock private Job job;
    @Mock private JobStatus status;
    @Mock private JobStatistics.LoadStatistics statistics;

    private BigQueryBatchWriter writer;

    /** What reached the upload channel, one entry per write, as text. */
    private final List<String> uploaded = new ArrayList<>();

    @BeforeEach
    void setUp() {
        writer = new BigQueryBatchWriter(bigQuery);
    }

    private void uploadSucceeds() throws IOException {
        when(bigQuery.writer(any(WriteChannelConfiguration.class))).thenReturn(channel);
        when(channel.write(any(ByteBuffer.class)))
                .thenAnswer(invocation -> {
                    ByteBuffer buffer = invocation.getArgument(0);
                    int length = buffer.remaining();
                    uploaded.add(StandardCharsets.UTF_8.decode(buffer).toString());
                    return length;
                });
    }

    private void loadJobEnds(BigQueryError error) throws InterruptedException {
        when(channel.getJob()).thenReturn(job);
        when(job.waitFor()).thenReturn(job);
        when(job.getStatus()).thenReturn(status);
        when(status.getError()).thenReturn(error);
    }

    @Test
    void append_UploadsOneJsonLinePerRow_AndReturnsTheRowsTheJobLoaded() throws Exception {
        uploadSucceeds();
        loadJobEnds(null);
        when(job.getStatistics()).thenReturn(statistics);
        when(statistics.getOutputRows()).thenReturn(2L);

        long loaded = writer.append(DATASET, TABLE, List.of(Map.of("lap", 1), Map.of("lap", 2)));

        assertEquals(2L, loaded);
        assertEquals(List.of("{\"lap\":1}\n", "{\"lap\":2}\n"), uploaded);
    }

    /**
     * Closing the channel ends the upload and starts the load job, so the job can only be read
     * after it. The channel is closed once.
     */
    @Test
    void append_ClosesTheChannelOnce_BeforeReadingTheJob() throws Exception {
        uploadSucceeds();
        loadJobEnds(null);
        when(job.getStatistics()).thenReturn(statistics);

        writer.append(DATASET, TABLE, List.of(Map.of("lap", 1)));

        InOrder order = inOrder(channel);
        order.verify(channel).write(any(ByteBuffer.class));
        order.verify(channel).close();
        order.verify(channel).getJob();
        verify(channel, times(1)).close();
    }

    @Test
    void append_StartsNoUpload_WhenThereAreNoRows() {
        assertEquals(0L, writer.append(DATASET, TABLE, List.of()));

        verifyNoInteractions(bigQuery);
    }

    @Test
    void append_Throws_WhenTheUploadFails() throws Exception {
        when(bigQuery.writer(any(WriteChannelConfiguration.class))).thenReturn(channel);
        when(channel.write(any(ByteBuffer.class))).thenThrow(new IOException("connection reset"));

        IllegalStateException e =
                assertThrows(
                        IllegalStateException.class,
                        () -> writer.append(DATASET, TABLE, List.of(Map.of("lap", 1))));

        assertEquals("Failed to write rows to f1_dataset.laps", e.getMessage());
        assertInstanceOf(IOException.class, e.getCause());
        verify(channel, never()).getJob();
    }

    @Test
    void append_Throws_WhenTheLoadJobFails() throws Exception {
        uploadSucceeds();
        loadJobEnds(new BigQueryError("invalid", "laps", "No such field: lapp"));

        IllegalStateException e =
                assertThrows(
                        IllegalStateException.class,
                        () -> writer.append(DATASET, TABLE, List.of(Map.of("lapp", 1))));

        assertTrue(e.getMessage().startsWith("BigQuery load job failed: "), e.getMessage());
    }

    @Test
    void append_Throws_WhenTheLoadJobIsGone() throws Exception {
        uploadSucceeds();
        when(channel.getJob()).thenReturn(job);
        when(job.waitFor()).thenReturn(null);

        IllegalStateException e =
                assertThrows(
                        IllegalStateException.class,
                        () -> writer.append(DATASET, TABLE, List.of(Map.of("lap", 1))));

        assertEquals("BigQuery load job disappeared before completion", e.getMessage());
    }
}
