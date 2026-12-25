// @vitest-environment node
import { test, expect, vi } from "vitest";
import { today } from "./evidence-policy.js";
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
      "name,state,source,email,town,minAcres,maxAcres,budget,demandConfirmed,excludedSections,confirmedOn\n" +
      suffix +
      ",FL,test," +
      email +
      ",Test,1,2,40000,true,10," +
      today();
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
      const { storageCheck } = await import("./release-health.js");
      await storageCheck();
      const card = (await view()).confirmations[0];
      const pause = {
        action: "reviewDemand",
        ...pair,
        pause: true,
        revision: card.revision,
      };
      expect((await pipeline(pause)).status).toBe("Paused");
      await expect(pipeline(pause)).rejects.toThrow(/changed/);
      const paused = (await view()).confirmations[0];
      const rules = Object.fromEntries(
        Object.entries(paused.rules).map(([k, v]) => [k, String(v)]),
      );
      expect(
        (
          await pipeline({
            ...pause,
            pause: false,
            revision: paused.revision,
            rules,
            source: "Updated direct confirmation",
            confirmedOn: today(),
            confirmed: true,
          })
        ).status,
      ).toBe("Current");
      await pipeline({
        ...pair,
        action: "facts",
        revision: (await pipeline({ ...pair, action: "detail" })).revision,
        facts: {
          town: "Test",
          state: "FL",
          apn: suffix,
          acres: 1.5,
          section: "9",
          zip: "",
          offMarket: true,
          owner: true,
          ownerRecord: "Test Seller",
          ownerCrossRecord: "test seller",
          ownerSource: "Assessor",
          ownerCrossSource: "Recorder",
          ownerOn: today(),
          listingSource: "Search record",
          listingOn: today(),
          intent: {
            position: "ready",
            on: today(),
            source: "Direct seller message",
          },
          ask: 3000000,
          costs: 50000,
          source: "test only",
        },
      });
      const detail = await pipeline({ ...pair, action: "detail" });
      const bad = { ...pair, action: "facts", revision: detail.revision };
      await expect(
        pipeline({ ...bad, revision: "stale", facts: detail.facts }),
      ).rejects.toThrow(/changed/);
      expect(
        (
          await pipeline({
            action: "board",
            filter: "Priority",
            ids: batch.ids,
          })
        ).matches.some((row: any) => row.seller === seller),
      ).toBe(true);
      for (const patch of [
        { ownerCrossRecord: "Other Seller" },
        { ownerCrossSource: "Assessor" },
        { listingOn: "2001-01-01" },
      ])
        await expect(
          pipeline({ ...bad, facts: { ...detail.facts, ...patch } }),
        ).rejects.toThrow();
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
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "0");
      await expect(pipeline(lookup)).rejects.toThrow(/budget/);
      expect(starts).toBe(0);
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "5");
      const job = await pipeline(lookup);
      await expect(pipeline(lookup)).rejects.toThrow(/limit/);
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "450");
      expect((await pipeline({ action: "poll", id: job.id })).status).toBe(
        "SUCCEEDED",
      );
      await expect(pipeline(lookup)).rejects.toThrow();
      expect(starts).toBe(1);
      expect(
        (await pipeline({ ...pair, action: "detail" })).jobs[0].clean,
      ).toBe(true);
      await expect(
        pipeline({
          ...pair,
          action: "contact",
          phone: "",
          email: recipient,
          crossEmail: recipient,
          verifiedOn: today(),
          verified: true,
          source: "Record",
          crossSource: "Record",
          doNotContact: false,
        }),
      ).rejects.toThrow();
      await pipeline({
        ...pair,
        action: "contact",
        phone: "",
        email: recipient,
        crossEmail: recipient,
        crossSource: "Other evidence",
        verifiedOn: today(),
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
      "name,source,state,zip,flCounty,section,excludedSections,demandConfirmed,budget,confirmedOn\n" +
      name +
      ",Test,FL,33935,36,3|9,10,true,20000," +
      today();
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
        searchConsent: true,
        revision: (await pipeline({ action: "board", ids: [buyer] }))
          .confirmations[0].revision,
        buyer,
        index,
        cursor: { start: 1, end: 10 },
      };
      vi.stubGlobal("fetch", controlled);
      vi.stubEnv("PORT_ENABLE_FL_DISCOVERY", "false");
      await expect(pipeline(scan)).rejects.toThrow();
      vi.stubEnv("PORT_ENABLE_FL_DISCOVERY", "true");
      await expect(
        pipeline({ ...scan, searchConsent: false }),
      ).rejects.toThrow();
      await expect(pipeline({ ...scan, revision: "old" })).rejects.toThrow();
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
      // A manually saved parcel must have the same protection as an imported one.
      await pool.query(
        "UPDATE port_parcel_candidates SET evidence=evidence-'origin' WHERE id=$1",
        [id],
      );
      expect(await researchCandidateOwner(id)).toBeNull();
      await expect(createSellerProspect(id)).rejects.toThrow(/listing/);
      await pool.query(
        "UPDATE port_parcel_candidates SET evidence=evidence || jsonb_build_object('origin','buyer_search') WHERE id=$1",
        [id],
      );
      const research = {
        action: "research",
        buyer,
        index,
        id,
        revision: checks[0].revision,
        offMarket: true,
        source: "isolated listing check",
        listingOn: today(),
      };
      for (const invalid of [
        { offMarket: false },
        { source: " " },
        { listingOn: "2001-01-01" },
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
      expect(detail.result.opportunity.interest).toBe("Unconfirmed");
      expect(
        (
          await pipeline({ action: "board", ids: [buyer], filter: "Priority" })
        ).matches.some((x: any) => x.seller === id),
      ).toBe(false);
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
