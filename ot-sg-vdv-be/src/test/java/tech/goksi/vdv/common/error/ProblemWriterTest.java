package tech.goksi.vdv.common.error;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ProblemWriterTest {

  private final JsonMapper mapper = JsonMapper.builder().build();
  private final ProblemWriter writer = new ProblemWriter(mapper);

  @Test
  void writesCodeWithDefaultStatus() throws Exception {
    MockHttpServletResponse response = new MockHttpServletResponse();

    writer.write(response, ErrorCode.ACCOUNT_SUSPENDED);

    assertThat(response.getStatus()).isEqualTo(403);
    assertThat(response.getContentType()).startsWith(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    JsonNode body = mapper.readTree(response.getContentAsString());
    assertThat(body.get("code").asString()).isEqualTo("ACCOUNT_SUSPENDED");
    assertThat(body.get("status").asInt()).isEqualTo(403);
  }

  @Test
  void statusOverrideIsUsedForRevokedSession() throws Exception {
    MockHttpServletResponse response = new MockHttpServletResponse();

    writer.write(response, ErrorCode.ACCOUNT_SUSPENDED, HttpStatus.UNAUTHORIZED);

    assertThat(response.getStatus()).isEqualTo(401);
    JsonNode body = mapper.readTree(response.getContentAsString());
    assertThat(body.get("code").asString()).isEqualTo("ACCOUNT_SUSPENDED");
    assertThat(body.get("status").asInt()).isEqualTo(401);
    assertThat(body.get("title").asString()).isEqualTo("Unauthorized");
  }
}
