"""Regression checks for built public PORT search pages."""
import json
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
BASE="https://nationwideport.com"
class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.canonicals=[]; self.meta={}; self.h1=0; self.bold=0; self.links=[]; self.graph=[]; self.capture=False; self.title=""; self.in_title=False
        self.feed(html)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="link" and a.get("rel")=="canonical": self.canonicals.append(a.get("href"))
        if tag=="meta": self.meta[a.get("name",a.get("property"))]=a.get("content")
        if tag=="title": self.in_title=True
        if tag=="h1": self.h1+=1
        if tag=="strong": self.bold+=1
        if tag=="a" and a.get("href"): self.links.append(a["href"])
        if tag=="script" and a.get("type")=="application/ld+json": self.capture=True
    def handle_data(self,data):
        if self.in_title: self.title+=data
        if self.capture:
            obj=json.loads(data)
            self.graph.extend(obj.get("@graph",[obj]))
    def handle_endtag(self,tag):
        if tag=="title": self.in_title=False
        if tag=="script": self.capture=False

class PublicSEO(unittest.TestCase):
    def test_search_metadata(self):
        dist=ROOT/"dist"
        if not dist.exists(): self.skipTest("Run npm run build before checking generated SEO")
        guides=json.loads((ROOT/"content/land-resources.json").read_text())
        static=["/","/landowners/","/how-it-works/","/property-research/","/about/","/privacy/","/terms/","/land-exchange/","/buy-land/","/sell-land/","/land-offer-calculator/"]
        for route in static+["/insights/"]+["/insights/"+g["slug"]+"/" for g in guides]:
            with self.subTest(route=route):
                page=Page((dist/route.strip("/")/"index.html").read_text())
                self.assertTrue(0<len(page.title)<=65,page.title)
                self.assertTrue(120<=len(page.meta["description"])<=165,page.meta["description"])
                for key in ["og:title","og:description","og:image","twitter:title","twitter:description","twitter:image"]:
                    self.assertTrue(page.meta.get(key),key)
                self.assertEqual(page.meta["description"],page.meta["og:description"])
                self.assertEqual(page.meta["description"],page.meta["twitter:description"])
                if route in static:
                    self.assertEqual(page.title,page.meta["og:title"])
                    self.assertEqual(page.title,page.meta["twitter:title"])
                    webpage=next(n for n in page.graph if str(n.get("@id","")).endswith("#webpage"))
                    self.assertEqual(webpage["name"],page.title)
                    self.assertEqual(webpage["description"],page.meta["description"])

    def test_contextual_links_and_article_dates(self):
        dist=ROOT/"dist"
        if not dist.exists(): self.skipTest("Run npm run build before checking generated SEO")
        guides=json.loads((ROOT/"content/land-resources.json").read_text())
        links=json.loads((ROOT/"content/resource-links.json").read_text())
        self.assertEqual(set(links),{g["slug"] for g in guides})
        sitemap=ET.parse(dist/"sitemap.xml")
        dates={n.find("{*}loc").text:n.findtext("{*}lastmod") for n in sitemap.findall("{*}url")}
        for guide in guides:
            with self.subTest(guide=guide["slug"]):
                route="/insights/"+guide["slug"]+"/"
                page=Page((dist/route.strip("/")/"index.html").read_text())
                self.assertEqual(dates[BASE+route],guide.get("updated",guide["published"]))
                for phrase,href in links[guide["slug"]]:
                    self.assertTrue(any(phrase in section[1] for section in guide["sections"]))
                    self.assertIn(href,page.links)
                    target=urlsplit(href)
                    file=dist/target.path.strip("/")/"index.html"
                    self.assertTrue(file.is_file(),href)
                    if target.fragment:
                        self.assertIn('id="'+target.fragment+'"',file.read_text(),href)

    def test_built_pages(self):
        dist=ROOT/"dist"
        if not dist.exists(): self.skipTest("Run npm run build before checking generated SEO")
        guides=json.loads((ROOT/"content/land-resources.json").read_text())
        paths=["/","/landowners/","/how-it-works/","/property-research/","/about/","/privacy/","/terms/","/land-exchange/","/buy-land/","/sell-land/","/insights/","/land-offer-calculator/"]+["/insights/"+g["slug"]+"/" for g in guides]
        sitemap=[e.text for e in ET.parse(dist/"sitemap.xml").findall(".//{*}loc")]
        self.assertEqual(len(sitemap),len(set(sitemap)))
        self.assertFalse(any(urlsplit(u).query for u in sitemap))
        descriptions=set()
        for route in paths:
            with self.subTest(route=route):
                page=Page((dist/route.strip("/")/"index.html").read_text())
                self.assertEqual(page.canonicals,[BASE+route])
                self.assertIn(BASE+route,sitemap)
                self.assertEqual(page.h1,1)
                self.assertGreater(page.bold,0)
                for key in ["description","robots","og:title","og:description","og:url","twitter:card"]:
                    self.assertTrue(page.meta.get(key),key)
                self.assertEqual(page.meta["og:url"],BASE+route)
                self.assertNotIn(page.meta["description"],descriptions)
                descriptions.add(page.meta["description"])
                if route!="/":
                    self.assertIn("BreadcrumbList",[x.get("@type") for x in page.graph])
                if route.startswith("/insights/") and route!="/insights/":
                    self.assertIn("Article",[x.get("@type") for x in page.graph])
                    self.assertIn("/land-exchange/",page.links)
                    external={href for href in page.links if urlsplit(href).scheme=="https" and urlsplit(href).hostname not in {"nationwideport.com","www.nationwideport.com"}}
                    self.assertGreaterEqual(len(external),2)
                    self.assertGreaterEqual(page.bold,2)
                for href in page.links:
                    if href.startswith("/") and not href.startswith("//"):
                        target=urlsplit(href).path
                        if target.endswith("/"):
                            self.assertTrue((dist/target.strip("/")/"index.html").is_file(),href)

    def test_audit_register(self):
        guides=json.loads((ROOT/"content/land-resources.json").read_text())
        data=json.loads((ROOT/"content/seo-audit-register.json").read_text())
        self.assertEqual(data["schemaVersion"],1)
        pages=data["pages"]
        routes=[p["route"] for p in pages]
        expected={"/","/landowners/","/how-it-works/","/property-research/","/about/","/privacy/","/terms/","/land-exchange/","/buy-land/","/sell-land/","/insights/","/land-offer-calculator/"}|{"/insights/"+g["slug"]+"/" for g in guides}
        self.assertEqual(set(routes),expected)
        self.assertEqual(len(routes),len(expected))
        for p in pages:
            self.assertTrue(p["targetQuery"].strip())
            audit=p["ahrefs"]
            self.assertIn(audit["status"],{"pending_access","pending_review","verified"})
            if audit["status"]=="verified":
                self.assertEqual(p["querySource"],"ahrefs_verified")
                for key in ("auditDate","evidenceRef","keywordVolume","keywordDifficulty","competitorGap","technicalAudit"):
                    self.assertIsNotNone(audit[key],key)
                self.assertTrue(audit["evidenceRef"].strip())
            else:
                self.assertEqual(p["querySource"],"editorial_candidate_not_ahrefs_verified")
                for key in ("auditDate","evidenceRef","keywordVolume","keywordDifficulty","ranking","competitorGap","technicalAudit"):
                    self.assertIsNone(audit[key],key)

if __name__=="__main__": unittest.main()
