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
        self.canonicals=[]; self.meta={}; self.h1=0; self.bold=0; self.links=[]; self.graph=[]; self.capture=False
        self.feed(html)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="link" and a.get("rel")=="canonical": self.canonicals.append(a.get("href"))
        if tag=="meta": self.meta[a.get("name",a.get("property"))]=a.get("content")
        if tag=="h1": self.h1+=1
        if tag=="strong": self.bold+=1
        if tag=="a" and a.get("href"): self.links.append(a["href"])
        if tag=="script" and a.get("type")=="application/ld+json": self.capture=True
    def handle_data(self,data):
        if self.capture:
            obj=json.loads(data)
            self.graph.extend(obj.get("@graph",[obj]))
    def handle_endtag(self,tag):
        if tag=="script": self.capture=False

class PublicSEO(unittest.TestCase):
    def test_built_pages(self):
        dist=ROOT/"dist"
        if not dist.exists(): self.skipTest("Run npm run build before checking generated SEO")
        guides=json.loads((ROOT/"content/land-resources.json").read_text())
        paths=["/land-exchange/","/buy-land/","/sell-land/","/insights/"]+["/insights/"+g["slug"]+"/" for g in guides]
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
                self.assertIn("BreadcrumbList",[x.get("@type") for x in page.graph])
                if route.startswith("/insights/") and route!="/insights/":
                    self.assertIn("Article",[x.get("@type") for x in page.graph])
                    self.assertIn("/land-exchange/",page.links)
                for href in page.links:
                    if href.startswith("/") and not href.startswith("//"):
                        target=urlsplit(href).path
                        if target.endswith("/"):
                            self.assertTrue((dist/target.strip("/")/"index.html").is_file(),href)

if __name__=="__main__": unittest.main()
