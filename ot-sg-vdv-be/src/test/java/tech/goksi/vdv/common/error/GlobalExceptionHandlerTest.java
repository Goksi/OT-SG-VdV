package tech.goksi.vdv.common.error;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.request.ServletWebRequest;

@WebMvcTest(ErrorProbeController.class)
@AutoConfigureMockMvc(addFilters = false)
class GlobalExceptionHandlerTest {

  @Autowired MockMvc mvc;

  @Test
  void apiExceptionBecomesProblemWithCode() throws Exception {
    mvc.perform(get("/test/errors/api-exception"))
        .andExpect(status().isConflict())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.type").value("about:blank"))
        .andExpect(jsonPath("$.code").value("PHONE_TAKEN"))
        .andExpect(jsonPath("$.status").value(409));
  }

  @Test
  void beanValidationMapsToFieldCodes() throws Exception {
    mvc.perform(post("/test/errors/validate").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[?(@.field == 'name')].code").value("REQUIRED"));

    mvc.perform(
            post("/test/errors/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"n\",\"code\":\"abcd\",\"email\":\"x\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[*].field", containsInAnyOrder("code", "email")))
        .andExpect(jsonPath("$.fieldErrors[?(@.field == 'code')].code").value("TOO_LONG"))
        .andExpect(jsonPath("$.fieldErrors[?(@.field == 'email')].code").value("EMAIL_INVALID"));
  }

  @Test
  void unreadableJsonIsValidationFailed() throws Exception {
    mvc.perform(post("/test/errors/validate").contentType(MediaType.APPLICATION_JSON).content("{"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void unknownExceptionIs500WithoutDetailLeak() throws Exception {
    mvc.perform(get("/test/errors/boom"))
        .andExpect(status().isInternalServerError())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("INTERNAL"))
        .andExpect(jsonPath("$.detail", not(containsString("secret"))));
  }

  @Test
  void methodValidationKeepsFieldErrors() throws Exception {
    mvc.perform(
            post("/test/errors/validate-with-param")
                .param("size", "5")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[?(@.field == 'name')].code").value("REQUIRED"));

    mvc.perform(
            post("/test/errors/validate-with-param")
                .param("size", "500")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"n\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[?(@.field == 'size')].code").value("OUT_OF_RANGE"));
  }

  @Test
  void otherClientErrorsAreNotValidationFailed() throws Exception {
    mvc.perform(patch("/test/errors/validate").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isMethodNotAllowed())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("INTERNAL"));

    mvc.perform(post("/test/errors/validate").contentType(MediaType.TEXT_PLAIN).content("x"))
        .andExpect(status().isUnsupportedMediaType())
        .andExpect(jsonPath("$.code").value("INTERNAL"));
  }

  @Test
  void committedResponseIsLeftAlone() {
    MockHttpServletResponse response = new MockHttpServletResponse();
    response.setCommitted(true);
    ServletWebRequest request = new ServletWebRequest(new MockHttpServletRequest(), response);

    ResponseEntity<Object> result =
        new GlobalExceptionHandler()
            .handleExceptionInternal(
                new IllegalStateException("late"), null, new HttpHeaders(), HttpStatus.BAD_REQUEST, request);

    assertThat(result).isNull();
  }

  @Test
  void unknownRouteIsNotFound() throws Exception {
    mvc.perform(get("/test/errors/does-not-exist"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
  }
}
