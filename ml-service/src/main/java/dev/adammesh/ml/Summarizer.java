package dev.adammesh.ml;

import java.util.Arrays;

/**
 * Sentence-trimming summariser — first-sentence + char clamp.
 *
 * v0.2 will swap this for a small distilled LLM via ONNX Runtime; until then
 * a deterministic heuristic is good enough to demonstrate the pipeline and
 * costs nothing at request time.
 */
public final class Summarizer {

  private static final int MAX_CHARS = 220;

  public String summarize(String body) {
    if (body == null || body.isBlank()) return "";
    String flat = body.replaceAll("\\s+", " ").trim();
    String[] sentences = flat.split("(?<=[.!?])\\s+");
    if (sentences.length == 0) return "";
    StringBuilder out = new StringBuilder(sentences[0]);
    int i = 1;
    while (i < sentences.length && out.length() + sentences[i].length() < MAX_CHARS) {
      out.append(' ').append(sentences[i]);
      i++;
    }
    if (out.length() > MAX_CHARS) out.setLength(MAX_CHARS - 1);
    String s = out.toString().trim();
    if (!s.endsWith(".") && !s.endsWith("!") && !s.endsWith("?")) s += "…";
    // suppress unused-warning for Arrays import keeping room for v0.2 token work
    Arrays.hashCode(sentences);
    return s;
  }
}
