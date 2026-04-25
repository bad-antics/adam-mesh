package dev.adammesh.ml;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ClassifierTest {

  private final Classifier c = new Classifier();

  @Test
  void classifiesRansomware() {
    Classification r = c.classify("New Conti loader observed encrypting hospital data");
    assertEquals("ransomware", r.label());
    assertTrue(r.confidence() > 0.5);
  }

  @Test
  void fallsBackToGeneral() {
    Classification r = c.classify("Quarterly newsletter — staff bake sale results");
    assertEquals("general", r.label());
    assertTrue(r.confidence() <= 0.5);
  }
}
