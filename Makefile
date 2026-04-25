.PHONY: install crawl transform web ml share test clean

# ── defaults ────────────────────────────────────────────────────────────
URL ?= https://feeds.bbci.co.uk/news/rss.xml
IN  ?= out/feed-001.adam.xml
PORT ?= 5173

install:
	@command -v bun >/dev/null || (echo "Install Bun: curl -fsSL https://bun.sh/install | bash" && exit 1)
	bun install
	@if [ -d ml-service ] && [ ! -f ml-service/gradlew ]; then \
		echo "[ml] gradle wrapper not present — run 'cd ml-service && gradle wrapper' once"; \
	fi

crawl:
	@mkdir -p out
	bun run crawler/index.ts --url "$(URL)" --out out

transform:
	bun run crawler/transform.ts --in "$(IN)" --out "$(IN:.adam.xml=.html)"

web:
	bun run --hot web/server.ts --port $(PORT)

ml:
	cd ml-service && ./gradlew run

share:
	bun run p2p/share.ts --pack "$(PACK)" --peer "$(PEER)"

test:
	bun test

clean:
	rm -rf out node_modules ml-service/build ml-service/.gradle
