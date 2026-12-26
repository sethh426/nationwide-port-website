// @vitest-environment node
import { test, expect, vi } from "vitest";
import { today } from "./evidence-policy.js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
test.skipIf(
  process.env.PORT_INTEGRATION_TEST !== "1" ||
    !process.env.DATABASE_URL?.endsWith("/port_test"),
)(
  "isolated seller through imported criteria to simulated approved delivery",
  async () => {
    const { pool } = await import("../db/index.js");
    await pool.query(readFileSync("server/parcel-candidates.sql", "utf8"));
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
      assignmentApproved: true,
      confirmed: true,
      evidence: "Isolated test",
    };
    let tabs: any[] = [],
      deliveries = 0;
    try {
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
          parcelOn: today(),
          ownerOn: today(),
          mailing: {
            firstName: "Test",
            lastName: "Seller",
            street: "101 Main Street",
            city: "Test",
            state: "FL",
            zip: "33101",
          },
          flCounty: "41",
          listingStatus: "clear",
          listingCrossSource: "Secondary record",
          listingSource: "Search record",
          target: 100000,
          reserve: 50000,
          partnerShareBps: 0, partnerShareBasis: "gross_fee",
          partnerShareSource: "Confirmed sole PORT fee", partnerShareOn: today(),
          costOn: today(),
          costSource: "Closing worksheet",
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
      const check = {
        ...pair,
        action: "qualify",
        siteEvidence: "Survey record",
        permissionOn: today(),
        complianceEvidence: "Approved source",
        permitted: true,
        confirmed: true,
        evidence: "Reviewed land",
      };
      await expect(
        pipeline({ ...check, revision: detail.result.revision }),
      ).rejects.toThrow();
      const sales = Array.from({ length: 6 }, (_, i) => ({
        parcelId: "lot-" + i,
        transactionId: "sale-" + i,
        marketId: "Area",
        useClass: "000",
        acres: 1.5,
        distanceMiles: 0.5,
        armsLength: true,
        vacant: true,
        singleParcel: true,
        saleType: "closed",
        priceCents: 3900000 + i * 1000,
        soldAt: new Date(Date.now() - (40 + i * 32) * 86400000)
          .toISOString()
          .slice(0, 10),
        retrievedAt: new Date().toISOString(),
        sourceUrl: "https://example.invalid/sale/" + i,
      }));
      for (const dataset of [
        {
          checked: true,
          marketId: "Area",
          useClass: "000",
          range: { lowCents: 4000000 },
        },
        { checked: false, marketId: "Area", useClass: "000", sales },
      ]) {
        await expect(
          pipeline({
            ...pair,
            action: "importSales",
            revision: detail.revision,
            dataset,
          }),
        ).rejects.toThrow();
      }
      await pipeline({
        ...pair,
        action: "importSales",
        revision: detail.revision,
        dataset: { checked: true, marketId: "Area", useClass: "000", sales },
      });
      // A verified, off-market parcel can use permitted free contact evidence
      // before an owner responds. Paid lookup and qualification remain blocked.
      const priced = await pipeline({ ...pair, action: "detail" });
      await pipeline({ ...pair, action: "facts", revision: priced.revision,
        facts: { ...priced.facts, intent: undefined, ask: null } });
      const unpriced = await pipeline({ ...pair, action: "detail" });
      expect(unpriced.canManualResearch).toBe(true);
      expect(unpriced.canEnrich).toBe(false);
      expect(unpriced.guide.next.id).toBe("contact");
      await expect(pipeline({ ...check, revision: unpriced.result.revision })).rejects.toThrow();
      await expect(pipeline({ ...pair, action: "lookup", revision: unpriced.result.revision,
        authorized: true, source: "AnyWho", attempts: 0 })).rejects.toThrow();
      await pipeline({ ...pair, action: "facts", revision: unpriced.revision, facts: priced.facts });
      const revision = (await pipeline({ ...pair, action: "detail" })).result
        .revision;
      await pipeline({
        ...check,
        revision,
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
      vi.stubEnv("PORT_APIFY_BILLING_REVIEWED", "true");
      vi.stubEnv("PORT_APIFY_APPROVED", "AnyWho,USPhoneBook,Whitepages");
      vi.stubEnv(
        "PORT_APIFY_ORIGINS",
        "AnyWho=first.invalid,USPhoneBook=second.invalid,Whitepages=third.invalid",
      );
      let starts = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init: RequestInit) => {
          if (init.method === "POST") starts++;
          return new Response(
            JSON.stringify(
              url.includes("/items?")
                ? [
                    {
                      name: "Other Seller",
                      phone: "2025550102",
                      currentAddress: "101 Main St, Test, FL 33101",
                    },
                    {
                      name: "Test Seller",
                      phone: "2025550101",
                      currentAddress: "101 Main St, Test, FL 33101",
                    },
                  ]
                : {
                    data: {
                      id: "test123456789",
                      status: "SUCCEEDED",
                      usageTotalUsd: 0.02,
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
        revision,
        authorized: true,
        source: "AnyWho",
        attempts: 0,
      };
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "0");
      await expect(pipeline(lookup)).rejects.toThrow(/budget/);
      expect(starts).toBe(0);
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "5");
      vi.stubEnv("PORT_APIFY_BILLING_REVIEWED", "false");
      await expect(pipeline(lookup)).rejects.toThrow(/pricing/);
      vi.stubEnv("PORT_APIFY_BILLING_REVIEWED", "true");
      const job = await pipeline(lookup);
      await expect(pipeline(lookup)).rejects.toThrow(/limit/);
      const ageJob = (hours: number) =>
        pool.query(
          "UPDATE port_lead_activity SET created_at=now()-$2::int * interval '1 hour' WHERE id=$1",
          [job.id, hours],
        );
      // An unfinished lookup still blocks paid starts after the window ends.
      await ageJob(745);
      expect(await pipeline({ action: "provider" })).toMatchObject({
        reservedCents: 0,
        open: 1,
        missing: 1,
        availableStarts: 0,
      });
      await expect(pipeline(lookup)).rejects.toThrow(/Reconcile/);
      await ageJob(0);
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "450");
      expect(await pipeline({ action: "provider" })).toMatchObject({
        open: 1,
        missing: 1,
        availableStarts: 0,
      });
      expect((await pipeline({ action: "poll", id: job.id })).status).toBe(
        "SUCCEEDED",
      );
      // Check both sides of the 31-day boundary with the real locked ledger.
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "5");
      await ageJob(743);
      await expect(pipeline(lookup)).rejects.toThrow(
        /31-day reservation limit/,
      );
      await ageJob(745);
      expect(await pipeline({ action: "provider" })).toMatchObject({
        reservedCents: 0,
        knownMicros: 0,
        availableStarts: 1,
      });
      await ageJob(0);
      vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "450");
      await expect(pipeline(lookup)).rejects.toThrow();
      expect(starts).toBe(1);
      expect(await pipeline({ action: "provider" })).toMatchObject({
        knownMicros: 20000,
        missing: 0,
        open: 0,
        availableStarts: 89,
      });
      const getResearch = () => pipeline({ ...pair, action: "detail" });
      const first = await getResearch();
      expect(first.jobs[0].clean).toBe(true);
      expect(first.resolution.grade).toBe("Moderate");
      expect(JSON.stringify(first)).not.toContain("2025550102");
      expect(first.sources).toEqual(["USPhoneBook", "Whitepages"]);
      const second = { ...lookup, source: "USPhoneBook", attempts: 1 };
      await expect(pipeline({ ...second, attempts: 0 })).rejects.toThrow();
      await expect(
        pipeline({ ...second, authorized: false }),
      ).rejects.toThrow();
      expect(starts).toBe(1);
      const cross = await pipeline(second);
      await pipeline({ action: "poll", id: cross.id });
      expect(starts).toBe(2);
      expect((await getResearch()).resolution.phone.candidates).toEqual([
        {
          value: "2025550101",
          grade: "High",
          independent: true,
          sources: expect.arrayContaining(["AnyWho", "USPhoneBook"]),
        },
      ]);
      expect((await getResearch()).contact).toBeUndefined();
      await expect(
        pipeline({ ...lookup, source: "Whitepages", attempts: 2 }),
      ).rejects.toThrow();
      expect(starts).toBe(2);
      await pipeline({
        ...pair,
        action: "identityRecord",
        revision,
        authorized: true,
        origin: "manual.invalid",
        reference: "File review",
        on: today(),
        email: "other@example.invalid",
        name: "Test Seller",
        address: "101 Main St, Test, FL 33101",
      });
      const review = {
        ...pair,
        action: "identityReview",
        revision,
        authorized: true,
        field: "phone",
        value: "2025550101",
        on: today(),
        reference: "Direct confirmation",
      };
      await pipeline({ ...review, outcome: "confirmed" });
      expect((await getResearch()).resolution.phone.candidates[0].grade).toBe(
        "Confirmed",
      );
      const saveNumber = {
        ...pair,
        action: "contact",
        phone: "2025550101",
        email: "",
        source: "Test source",
        verified: false,
        doNotContact: false,
      };
      await pipeline(saveNumber);
      await pipeline({
        ...review,
        outcome: "wrong",
        reference: "Wrong number reported",
      });
      const after = await getResearch();
      expect(after.contact.phone).toBe("");
      expect(after.resolution.phone.candidates).toEqual([]);
      await expect(
        pipeline({ ...saveNumber, phone: "+1 (202) 555-0101" }),
      ).rejects.toThrow(/wrong party/);
      expect(starts).toBe(2);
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
      const decision = {
        ...pair,
        action: "decision",
        revision,
        on: today(),
        authorized: true,
        evidence: "Review reference",
      };
      await expect(
        pipeline({ ...decision, outcome: "accepted" }),
      ).rejects.toThrow();
      await pipeline({ ...decision, outcome: "presented" });
      await pipeline({ ...decision, outcome: "accepted" });
      await pipeline({
        ...pair,
        revision,
        offerRef: "Offer file",
        offerOn: today(),
        offerExpires: "2099-01-01",
        assignmentRef: "Written consent",
        legalRef: "State review",
        funds: 5000,
        upfront: 0,
        proofOfFunds: "Funding record",
        operatorApproved: true,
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
      await expect(
        pipeline({ ...pair, action: "draft", ...approved, deposit: "50.01" }),
      ).rejects.toThrow();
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
      const { updateTransaction, saveDeal } = await import("./deal-engine.js");
      const { revenueSummary } = await import("./revenue-summary.js");
      const t = {
        buyerId: pair.buyer,
        sellerId: seller,
        confirmed: true,
        evidence: "Operator verified",
        titleCompany: "Example",
        closingDate: "2099-01-01",
        receivedCents: null,
      };
      await expect(
        saveDeal({
          ...t,
          stage: "closed",
          sellerPrice: 1,
          buyerOffer: 2,
          costs: 0,
        }),
      ).rejects.toThrow();
      await expect(
        updateTransaction({ ...t, stage: "closed", receivedCents: 1 }),
      ).rejects.toThrow();
      await updateTransaction({
        ...t,
        stage: "under_contract",
        signedContract: "Executed contract",
        assignmentProof: "Assignment clause",
        diligenceDue: today(),
      });
      await updateTransaction({
        ...t,
        stage: "title_review",
        titleProof: "Title file",
      });
      await updateTransaction({
        ...t,
        stage: "closing_scheduled",
        placementProof: "Assignment acceptance",
        clearance: "Title clearance",
        closingDate: today(),
      });
      const close = {
        ...t,
        stage: "closed",
        closingDate: today(),
        costRef: "Actual costs",
        settlementRef: "Closing statement",
        disbursementRef: "Receipt " + suffix,
        receivedCents: 590000,
        actualCosts: 50000,
        withheld: 10000,
        statementFee: 600000, partnerPaidCents: 0,
      };
      await expect(
        updateTransaction({ ...close, receivedCents: 590001 }),
      ).rejects.toThrow();
      await expect(
        updateTransaction({ ...close, disbursementRef: close.settlementRef }),
      ).rejects.toThrow();
      expect((await revenueSummary()).closedCount).toBe(0);
      await updateTransaction(close);
      await expect(updateTransaction(close)).rejects.toThrow();
      expect(await revenueSummary()).toMatchObject({
        receivedCents: 590000,
        closedCount: 1,
        realizedCents: 550000,
        metrics: {
          acceptance: { numerator: 1 },
          contract: { numerator: 1 },
          close: { numerator: 1 },
        },
      });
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
    await pool.query(readFileSync("server/parcel-candidates.sql", "utf8"));
    const { pipeline } = await import("./pipeline.js");
    const {
      createSellerProspect,
      researchCandidateOwner,
      listParcelCandidates,
    } = await import("./parcel-candidates.js");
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
        listingStatus: "clear",
        listingCrossSource: "Second test source",
        listingOn: today(),
      };
      for (const invalid of [
        { offMarket: false },
        { listingStatus: "withdrawn" },
        { listingStatus: "expired" },
        { listingCrossSource: "isolated listing check" },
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
      expect(
        (await listParcelCandidates()).find((row) => row.id === id)?.evidence
          .listedAt,
      ).toBe(held.rows[0].listedAt);
      const original = await pool.query(
        "SELECT evidence FROM port_parcel_candidates WHERE id=$1",
        [id],
      );
      expect(original.rows[0].evidence.listedAt).toBeUndefined();
      await expect(
        pipeline({ ...research, action: "listed" }),
      ).rejects.toThrow();
      await expect(pipeline(research)).rejects.toThrow();
      expect(lookups).toBe(0);
      await pipeline({
        ...research,
        action: "recheck",
        revision: held.rows[0].checks[0].revision,
      });
      const updated = await pipeline(request);
      expect(updated.total).toBe(1);
      await expect(pipeline(research)).rejects.toThrow();
      research.revision = updated.rows[0].checks[0].revision;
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
      const siteRequest = {
        action: "siteEvidence", buyer, index, seller: id, revision: detail.result.revision,
        expected: detail.siteEvent.id,
        record: { proposedUse: "residential", apn, county: "Hendry", rows: [{
          key: "site:legalAccess", value: true, sourceUrl: "https://example.invalid/deed",
          checkedOn: today(), note: "Synthetic deed review", reviewed: true,
        }] },
      };
      await expect(pipeline({ ...siteRequest, revision: "stale" })).rejects.toThrow();
      await pipeline(siteRequest);
      await expect(pipeline(siteRequest)).rejects.toThrow(/changed/);
      const siteDetail = await pipeline({ action: "detail", buyer, index, seller: id });
      expect(siteDetail.siteEvent.record.rows[0].key).toBe("site:legalAccess");
      const siteLog = (await pool.query(
        "SELECT id,payload FROM port_lead_activity WHERE inquiry_id=$1 AND action='flow_site'", [id],
      )).rows[0];
      expect(siteLog.payload).not.toContain("Synthetic deed review");
      expect(decryptRecord(siteLog.payload, "activity:" + siteLog.id)).toMatchObject({
        buyer, revision: detail.result.revision, record: { parcelId: id },
      });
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
