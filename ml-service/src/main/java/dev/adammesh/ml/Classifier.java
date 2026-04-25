package dev.adammesh.ml;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Lexical classifier — placeholder for v0.1.
 *
 * Replace with a Tribuo logistic-regression model trained on labelled feeds
 * for v0.2. The {@link #classify(String)} signature is the API contract.
 */
public final class Classifier {

  /** Topic → keyword fingerprint. Order matters only for deterministic ties. */
  private static final Map<String, List<String>> LEXICONS = new LinkedHashMap<>();

  static {
    LEXICONS.put("ransomware",        List.of("ransomware", "conti", "lockbit", "ransom", "encryptor"));
    LEXICONS.put("phishing",          List.of("phishing", "credential", "harvest", "spoof", "lure"));
    LEXICONS.put("vulnerability",     List.of("cve", "0day", "zero-day", "exploit", "rce", "lpe"));
    LEXICONS.put("malware",           List.of("malware", "trojan", "loader", "stealer", "rat"));
    LEXICONS.put("route-disruption",  List.of("closure", "re-route", "traffic", "i-285", "highway"));
    LEXICONS.put("weather",           List.of("storm", "flood", "snow", "hurricane", "wildfire"));
    LEXICONS.put("breach",            List.of("breach", "leak", "exposed", "dumped", "data-loss"));
  }

  /** Returns the best-matching label and a confidence in [0,1]. */
  public Classification classify(String text) {
    String t = text.toLowerCase(Locale.ROOT);
    String best = "general";
    double bestScore = 0.0;
    for (Map.Entry<String, List<String>> e : LEXICONS.entrySet()) {
      double hits = 0;
      for (String kw : e.getValue()) {
        if (t.contains(kw)) hits++;
      }
      double score = hits / Math.max(1.0, e.getValue().size());
      if (score > bestScore) { bestScore = score; best = e.getKey(); }
    }
    // Map to a softer confidence so the UI doesn't see hard 1.0/0.0.
    double conf = 0.5 + 0.5 * bestScore;
    if (bestScore == 0.0) conf = 0.4;
    return new Classification(best, conf);
  }
}
