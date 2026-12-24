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
