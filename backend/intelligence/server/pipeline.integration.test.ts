// @vitest-environment node
import { test, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
test.skipIf(
  process.env.PORT_INTEGRATION_TEST !== "1" ||
    !process.env.DATABASE_URL?.endsWith("/port_test"),
)(
  "isolated seller through imported criteria to simulated approved delivery",
  async () => {
    const { pool } = await import("../db/index.js");
    const { pipeline } = await import("./pipeline.js");
    const { encryptRecord } = await import("./encryption.js");
    const seller = randomUUID(),
      suffix = randomUUID(),
      email = suffix + "@example.invalid";
    const ids = [seller];
    const csv =
      "name,state,source,email,town,minAcres,maxAcres,budget,demandConfirmed,excludedSections\n" +
      suffix +
      ",FL,test," +
      email +
      ",Test,1,2,40000,true,10";
    const envelope = randomUUID(),
      recipient = "test-" + email;
    const approved = {
      deposit: "50",
      inspection: "14",
      assignment: "Explicit review test",
      confirmed: true,
      evidence: "Isolated test",
    };
    let tabs: any[] = [],
      deliveries = 0;
    try {
      await pool.query(
        "CREATE TABLE IF NOT EXISTS port_parcel_candidates(id uuid PRIMARY KEY,assessment_id text,state text,status text,evidence jsonb,jurisdiction_id text,created_at timestamptz default now(),updated_at timestamptz default now(),unique(state,jurisdiction_id,assessment_id))",
      );
      await pool.query(
        "INSERT INTO port_inquiries(id,role,payload) VALUES($1,'landowner',$2)",
        [
          seller,
          encryptRecord(
            { name: "Test Seller", property: "Test parcel" },
            "inquiry:" + seller,
          ),
        ],
      );
      expect((await pipeline({ action: "preview", csv })).added).toBe(1);
      const batch = await pipeline({ action: "import", csv });
      ids.push(...batch.ids);
      expect((await pipeline({ action: "import", csv })).added).toBe(0);
      const pair = { buyer: batch.ids[0], seller, index: 0 };
      const view = () =>
        pipeline({ action: "board", ids: batch.ids, filter: "Matched" });
      expect((await view()).counts.Matched).toBe(0);
      await pipeline({
        ...pair,
        action: "facts",
        facts: {
          town: "Test",
          state: "FL",
          apn: suffix,
          acres: 1.5,
          section: "9",
          zip: "",
          offMarket: true,
          owner: true,
          ask: 3000000,
          costs: 50000,
          source: "test only",
        },
      });
      await pipeline({
        ...pair,
        action: "qualify",
        confirmed: true,
        evidence: "test only",
      });
      expect((await view()).matches.some((x: any) => x.seller === seller)).toBe(
        true,
      );
      await expect(
        pipeline({ ...pair, action: "draft", ...approved }),
      ).rejects.toThrow();
      vi.stubEnv("APIFY_TOKEN", "fixture");
      vi.stubEnv("PORT_APIFY_APPROVED", "AnyWho");
      let starts = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init: RequestInit) => {
          if (init.method === "POST") starts++;
          return new Response(
            JSON.stringify(
              url.includes("/items?")
                ? [{ phone: "2025550101" }]
                : {
                    data: {
                      id: "test123456789",
                      status: "SUCCEEDED",
                      defaultDatasetId: "dataset123456",
                    },
                  },
            ),
          );
        }),
      );
      const lookup = {
        ...pair,
        action: "lookup",
        authorized: true,
        source: "AnyWho",
        owner: {
          firstName: "Test",
          lastName: "Seller",
          city: "Test",
          state: "FL",
        },
      };
      const job = await pipeline(lookup);
      expect((await pipeline({ action: "poll", id: job.id })).status).toBe(
        "SUCCEEDED",
      );
      await expect(pipeline(lookup)).rejects.toThrow();
      expect(starts).toBe(1);
      expect(
        (await pipeline({ ...pair, action: "detail" })).jobs[0].clean,
      ).toBe(true);
      await pipeline({
        ...pair,
        action: "contact",
        phone: "",
        email: recipient,
        verified: true,
        doNotContact: false,
        source: "test",
      });
      await pipeline({
        ...pair,
        action: "economics",
        sellerPrice: 3000000,
        buyerOffer: 3600000,
        costs: 50000,
        evidence: "test",
        titleCompany: "Example",
        closingDate: "2099-01-01",
      });
      vi.stubEnv("PORT_DS_HOST", "demo.docusign.net");
      vi.stubEnv("PORT_DS_TOKEN", "fixture");
      vi.stubEnv("PORT_DS_ACCOUNT", randomUUID());
      vi.stubEnv("PORT_DS_TEMPLATE_FL", randomUUID());
      vi.stubEnv("PORT_DS_SEND", "enabled");
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init: RequestInit) => {
          if (init.method === "POST")
            tabs = JSON.parse(String(init.body)).templateRoles[0].tabs.textTabs;
          if (init.method === "PUT") deliveries++;
          return new Response(
            JSON.stringify(
              url.includes("recipients")
                ? {
                    recipientCount: 1,
                    signers: [
                      {
                        roleName: "Seller",
                        email: recipient,
                        name: "Test Seller",
                        tabs: { signHereTabs: [{}], textTabs: tabs },
                      },
                    ],
                  }
                : {
                    envelopeId: envelope,
                    status: deliveries ? "sent" : "created",
                    lastModifiedDateTime: "test",
                  },
            ),
          );
        }),
      );
      expect(
        (await pipeline({ ...pair, action: "draft", ...approved })).envelope,
      ).toBe(envelope);
      const send = {
        ...pair,
        action: "send",
        ...approved,
        approve: envelope,
        recipient,
      };
      await expect(pipeline({ ...send, recipient: email })).rejects.toThrow();
      await expect(pipeline({ ...send, deposit: "1000" })).rejects.toThrow();
      expect(deliveries).toBe(0);
      expect((await pipeline(send)).status).toBe("sent");
      await expect(pipeline(send)).rejects.toThrow();
      expect(deliveries).toBe(1);
      const optOut = csv
        .split("\n")
        .map((r, i) => r + (i ? ",true" : ",doNotContact"))
        .join("\n");
      await pipeline({ action: "import", csv: optOut });
      expect((await view()).counts.Matched).toBe(0);
      await expect(pipeline({ ...pair, action: "detail" })).rejects.toThrow();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      await pool.query(
        "DELETE FROM port_lead_activity WHERE inquiry_id=ANY($1::uuid[])",
        [ids],
      );
      await pool.query("DELETE FROM port_inquiries WHERE id=ANY($1::uuid[])", [
        ids,
      ]);
    }
  },
  30000,
);

test.skipIf(
  process.env.PORT_INTEGRATION_TEST !== "1" ||
    !process.env.DATABASE_URL?.endsWith("/port_test"),
)(
  "buyer ZIP scan to listing check and encrypted seller handoff is repeatable and gated",
  async () => {
    const { pool } = await import("../db/index.js");
    const { pipeline } = await import("./pipeline.js");
    const { createSellerProspect, researchCandidateOwner } =
      await import("./parcel-candidates.js");
    const { decryptRecord } = await import("./encryption.js");
    const name = randomUUID(),
      apn = name.slice(0, 28),
      ids: string[] = [];
    const csv =
      "name,source,state,zip,flCounty,section,excludedSections,demandConfirmed,budget\n" +
      name +
      ",Test,FL,33935,36,3|9,10,true,20000";
    const attributes = {
      OBJECTID: 8,
      PARCEL_ID: apn,
      DOR_UC: "000",
      CO_NO: 36,
      PHY_ZIPCD: 33935,
      NO_BULDNG: 0,
      LND_SQFOOT: 10890,
      S_LEGAL: "PORT LABELLE UNIT 3 BLK 5",
    };
    let lookups = 0;
    const controlled = vi.fn(async (input: string) => {
      const fields = new URL(String(input)).searchParams.get("outFields");
      if (fields?.includes("OWN_NAME")) {
        lookups++;
        return Response.json({
          features: [
            { attributes: { ...attributes, OWN_NAME: "Test assessor" } },
          ],
        });
      }
      return Response.json({ features: [{ attributes }] });
    });
    try {
      const batch = await pipeline({ action: "import", csv });
      ids.push(...batch.ids);
      const buyer = ids[0],
        index = 0;
      const scan = {
        action: "discover",
        buyer,
        index,
        cursor: { start: 1, end: 10 },
      };
      vi.stubGlobal("fetch", controlled);
      vi.stubEnv("PORT_ENABLE_FL_DISCOVERY", "false");
      await expect(pipeline(scan)).rejects.toThrow();
      vi.stubEnv("PORT_ENABLE_FL_DISCOVERY", "true");
      expect(controlled).not.toHaveBeenCalled();
      expect(await pipeline(scan)).toMatchObject({
        added: 1,
        existing: 0,
        scanned: 1,
        next: null,
      });
      expect(await pipeline(scan)).toMatchObject({ added: 0, existing: 1 });
      const request = {
        action: "parcels",
        ids: [buyer],
        filter: "Check listing",
        page: 0,
        query: apn,
      };
      const queue = await pipeline(request);
      expect(queue.total).toBe(1);
      const [{ id, checks }] = queue.rows;
      ids.push(id);
      expect(await researchCandidateOwner(id)).toBeNull();
      await expect(createSellerProspect(id)).rejects.toThrow();
      const research = {
        action: "research",
        buyer,
        index,
        id,
        revision: checks[0].revision,
        offMarket: true,
        source: "isolated listing check",
      };
      for (const invalid of [
        { offMarket: false },
        { source: " " },
        { revision: "old" },
        { index: 3 },
      ])
        await expect(pipeline({ ...research, ...invalid })).rejects.toThrow();
      expect(lookups).toBe(0);
      await pipeline({ ...research, action: "listed" });
      const held = await pipeline({ ...request, filter: "Listed" });
      expect(held.rows[0].listedAt).toBeTruthy();
      await expect(pipeline(research)).rejects.toThrow();
      expect(lookups).toBe(0);
      await pipeline({
        ...research,
        action: "recheck",
        revision: held.rows[0].checks[0].revision,
      });
      expect((await pipeline(request)).total).toBe(1);
      expect((await pipeline(research)).duplicate).toBe(false);
      expect((await pipeline(request)).total).toBe(0);
      await expect(pipeline(research)).rejects.toThrow();
      expect(lookups).toBe(1);
      const detail = await pipeline({
        action: "detail",
        buyer,
        index,
        seller: id,
      });
      expect(detail.facts).toMatchObject({
        apn,
        flCounty: "36",
        section: "Unit 3",
        zip: "33935",
        acres: 0.25,
        offMarket: true,
        owner: false,
      });
      expect(detail.result.status).toBe("Review");
      expect(detail.result.needs).toContain("Verify ownership");
      const saved = (
        await pool.query("SELECT payload FROM port_inquiries WHERE id=$1", [id])
      ).rows[0].payload;
      expect(saved).not.toContain(research.source);
      expect(decryptRecord(saved, "inquiry:" + id)).toMatchObject({
        listingCheck: { source: research.source, buyer },
      });
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      await pool.query(
        "DELETE FROM port_lead_activity WHERE inquiry_id=ANY($1::uuid[])",
        [ids],
      );
      await pool.query("DELETE FROM port_inquiries WHERE id=ANY($1::uuid[])", [
        ids,
      ]);
      await pool.query(
        "DELETE FROM port_parcel_candidates WHERE assessment_id=$1",
        [apn],
      );
    }
  },
  30000,
);
