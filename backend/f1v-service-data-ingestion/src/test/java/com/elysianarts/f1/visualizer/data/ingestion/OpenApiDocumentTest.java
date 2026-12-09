package com.elysianarts.f1.visualizer.data.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.google.cloud.bigquery.BigQuery;
import com.google.cloud.firestore.Firestore;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.core.util.DefaultIndenter;
import tools.jackson.core.util.DefaultPrettyPrinter;
import tools.jackson.core.util.Separators;
import tools.jackson.databind.cfg.JsonNodeFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Keeps {@code docs/api/data-ingestion.json}, the committed reference for this service's REST API,
 * identical to the document the service serves at {@code /v3/api-docs}.
 *
 * <p>The committed copy leaves out {@code servers}, which names whichever host answered, and sorts
 * and indents the rest, so a change to the API shows up as a readable diff in review. After
 * changing a controller, or a type one accepts or returns, regenerate it from {@code backend/}:
 *
 * <pre>
 * ./mvnw -B test -Dtest=OpenApiDocumentTest -Dsurefire.failIfNoSpecifiedTests=false -Dapi-docs.write=true
 * </pre>
 */
@SpringBootTest(
        properties = {
            "f1v.redis.subscriber.enabled=false",
            "f1v.replay.command-listener.enabled=false",
            "management.health.redis.enabled=false"
        })
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OpenApiDocumentTest {

    private static final String NAME = "docs/api/data-ingestion.json";

    private static final Path DOCUMENT = Path.of("..", "..").resolve(NAME);

    @Autowired private MockMvc mockMvc;

    @MockitoBean private BigQuery bigQuery;

    @MockitoBean private Firestore firestore;

    @MockitoBean private LettuceConnectionFactory redisConnectionFactory;

    @Test
    void theCommittedDocumentMatchesWhatTheServiceServes() throws Exception {
        String served =
                mockMvc.perform(get("/v3/api-docs").with(jwt()))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(StandardCharsets.UTF_8);
        String expected = normalise(served);

        if (Boolean.getBoolean("api-docs.write")) {
            Files.createDirectories(DOCUMENT.getParent());
            Files.writeString(DOCUMENT, expected);
        }
        String committed = Files.exists(DOCUMENT) ? Files.readString(DOCUMENT) : "";
        assertThat(committed)
                .as(
                        "%s is out of step with the controllers: regenerate it (see this test's Javadoc)",
                        NAME)
                .isEqualTo(expected);
    }

    /** Sorted keys, two-space indents, one entry per line, LF line endings: diff-friendly. */
    private static String normalise(String served) {
        JsonMapper mapper =
                JsonMapper.builder().enable(JsonNodeFeature.WRITE_PROPERTIES_SORTED).build();
        ObjectNode document = (ObjectNode) mapper.readTree(served);
        document.remove("servers");
        DefaultIndenter indenter = new DefaultIndenter("  ", "\n");
        DefaultPrettyPrinter printer =
                new DefaultPrettyPrinter(
                                Separators.createDefaultInstance()
                                        .withObjectNameValueSpacing(Separators.Spacing.AFTER)
                                        .withObjectEmptySeparator("")
                                        .withArrayEmptySeparator(""))
                        .withObjectIndenter(indenter)
                        .withArrayIndenter(indenter);
        return mapper.writer().with(printer).writeValueAsString(document) + "\n";
    }
}
