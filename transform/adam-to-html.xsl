<?xml version="1.0" encoding="UTF-8"?>
<!--
  ADAM-XML → semantic HTML5 transform.
  Outputs a self-contained HTML fragment with schema.org microdata, suitable
  for embedding in the web UI or for static share-pack distribution.

  XSLT 3.0; runs under SaxonJS in browser/Bun and Saxon-HE on the JVM.
-->
<xsl:stylesheet
  version="3.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:a="https://adam-mesh.dev/proto/v1"
  xmlns:xs="http://www.w3.org/2001/XMLSchema"
  exclude-result-prefixes="a xs">

  <xsl:output method="html" version="5" indent="yes" omit-xml-declaration="yes"/>

  <xsl:template match="/a:adam">
    <section class="adam-feed" data-version="{@version}">
      <header class="adam-meta">
        <h2>Feed</h2>
        <dl>
          <xsl:if test="a:meta/a:source-feed">
            <dt>Source</dt><dd><a href="{a:meta/a:source-feed}"><xsl:value-of select="a:meta/a:source-feed"/></a></dd>
          </xsl:if>
          <xsl:if test="a:meta/a:generated">
            <dt>Generated</dt><dd><time><xsl:value-of select="a:meta/a:generated"/></time></dd>
          </xsl:if>
          <xsl:if test="a:meta/a:adapter">
            <dt>Adapter</dt><dd><code><xsl:value-of select="a:meta/a:adapter"/></code></dd>
          </xsl:if>
        </dl>
      </header>
      <ol class="adam-events">
        <xsl:apply-templates select="a:event">
          <xsl:sort select="a:when/@start" order="descending"/>
        </xsl:apply-templates>
      </ol>
    </section>
  </xsl:template>

  <xsl:template match="a:event">
    <li class="adam-event severity-{@severity}"
        itemscope="" itemtype="https://schema.org/Event"
        data-id="{@id}">
      <header>
        <h3 itemprop="name"><xsl:value-of select="a:title"/></h3>
        <p class="adam-when">
          <time itemprop="startDate" datetime="{a:when/@start}">
            <xsl:value-of select="a:when/@start"/>
          </time>
          <xsl:if test="a:when/@end">
            <xsl:text> → </xsl:text>
            <time itemprop="endDate" datetime="{a:when/@end}">
              <xsl:value-of select="a:when/@end"/>
            </time>
          </xsl:if>
        </p>
        <xsl:if test="a:where">
          <p class="adam-where" itemprop="location" itemscope=""
             itemtype="https://schema.org/Place"
             data-lat="{a:where/@lat}" data-lon="{a:where/@lon}">
            <xsl:value-of select="a:where/@label"/>
            <xsl:if test="a:where/@lat">
              <small> (<xsl:value-of select="a:where/@lat"/>, <xsl:value-of select="a:where/@lon"/>)</small>
            </xsl:if>
          </p>
        </xsl:if>
      </header>

      <xsl:if test="a:topic">
        <ul class="adam-topics">
          <xsl:for-each select="a:topic">
            <li class="topic"><xsl:value-of select="."/></li>
          </xsl:for-each>
        </ul>
      </xsl:if>

      <xsl:if test="a:body">
        <div class="adam-body" itemprop="description"
             data-mime="{a:body/@type}">
          <xsl:value-of select="a:body" disable-output-escaping="no"/>
        </div>
      </xsl:if>

      <xsl:if test="a:enrichment">
        <ul class="adam-enrichments">
          <xsl:for-each select="a:enrichment">
            <li class="enrich" data-from="{@from}" data-confidence="{@confidence}">
              <code><xsl:value-of select="@from"/></code>
              <xsl:text>: </xsl:text>
              <xsl:value-of select="."/>
              <xsl:if test="@confidence">
                <small> (<xsl:value-of select="format-number(@confidence * 100, '0')"/>%)</small>
              </xsl:if>
            </li>
          </xsl:for-each>
        </ul>
      </xsl:if>

      <xsl:if test="a:asset">
        <ul class="adam-assets">
          <xsl:for-each select="a:asset">
            <li class="asset" data-cid="{@cid}">
              <span class="asset-name"><xsl:value-of select="@name"/></span>
              <span class="asset-meta">
                <code><xsl:value-of select="@mime"/></code>
                <xsl:if test="@size">
                  <xsl:text> · </xsl:text>
                  <xsl:value-of select="@size"/> bytes
                </xsl:if>
              </span>
            </li>
          </xsl:for-each>
        </ul>
      </xsl:if>

      <footer class="adam-source">
        <a href="{a:source/@uri}" itemprop="url">source</a>
        <xsl:if test="a:source/@license">
          <span class="license"><xsl:value-of select="a:source/@license"/></span>
        </xsl:if>
      </footer>
    </li>
  </xsl:template>

</xsl:stylesheet>
