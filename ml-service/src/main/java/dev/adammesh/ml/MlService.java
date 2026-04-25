package dev.adammesh.ml;

import io.vertx.core.AbstractVerticle;
import io.vertx.core.Vertx;
import io.vertx.core.json.JsonObject;
import io.vertx.ext.web.Router;
import io.vertx.ext.web.handler.BodyHandler;

import java.util.Locale;

/**
 * adam-mesh ML enrichment service.
 *
 * Exposes:
 *   POST /classify    →  { label, confidence, summary }
 *   GET  /healthz     →  { ok: true }
 *
 * v0.1 ships a deliberately tiny lexical classifier so the wire-format and
 * deployment story can be exercised end-to-end. v0.2 swaps the body of
 * {@link Classifier#classify} for a real Tribuo / DJL model — the rest of
 * the platform never has to know.
 */
public final class MlService extends AbstractVerticle {

  private static final int PORT = Integer.parseInt(
      System.getenv().getOrDefault("ADAM_ML_PORT", "50051"));

  private final Classifier classifier = new Classifier();
  private final Summarizer summarizer = new Summarizer();

  @Override
  public void start() {
    Router router = Router.router(vertx);
    router.route().handler(BodyHandler.create());

    router.get("/healthz").handler(ctx ->
        ctx.json(new JsonObject().put("ok", true).put("version", "0.1.0")));

    router.post("/classify").handler(ctx -> {
      JsonObject body = ctx.body().asJsonObject();
      if (body == null) { ctx.response().setStatusCode(400).end("bad json"); return; }
      String title = body.getString("title", "");
      String text  = body.getString("body", "");
      String input = (title + "\n" + text).toLowerCase(Locale.ROOT);

      Classification c = classifier.classify(input);
      String summary  = summarizer.summarize(text);

      ctx.json(new JsonObject()
          .put("label", c.label())
          .put("confidence", c.confidence())
          .put("summary", summary));
    });

    vertx.createHttpServer()
        .requestHandler(router)
        .listen(PORT)
        .onSuccess(s -> System.out.println("[ml] listening on :" + PORT))
        .onFailure(Throwable::printStackTrace);
  }

  public static void main(String[] args) {
    Vertx.vertx().deployVerticle(new MlService());
  }
}
