package tech.goksi.vdv.config;

import java.security.SecureRandom;
import java.util.random.RandomGenerator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RandomConfig {

  /** Source of randomness for team generation; thread-safe. */
  @Bean
  public RandomGenerator random() {
    return new SecureRandom();
  }
}
