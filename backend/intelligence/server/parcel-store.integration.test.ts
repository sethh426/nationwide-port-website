// @vitest-environment node
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect, vi } from "vitest";
import pg from "pg";

// The CI service provisions a disposable postgres superuser. Exercise PORT
// under the documented application grants in a separate schema instead.
test.skipIf(
  process.env.PORT_INTEGRATION_TEST !== "1" ||
    !process.env.DATABASE_URL?.endsWith("/port_test"),
)(
  "restricted app role can import, deduplicate and record listing decisions without changing assessor rows",
  async () => {
    const connectionString = process.env.DATABASE_URL!;
    const admin = new pg.Client({ connectionString });
    await admin.connect();
    const scope = "test_port_" + randomUUID().replaceAll("-", "");
    const app = new pg.Pool({
      connectionString,
      options: "-c search_path=" + scope + " -c role=" + scope,
    });
    try {
      await admin.query("CREATE ROLE " + scope + " NOLOGIN");
      await admin.query(
        "CREATE SCHEMA " + scope + ";SET search_path TO " + scope,
      );
      for (const name of ["parcel-candidates", "inquiries", "lead-management"])
        await admin.query(readFileSync("server/" + name + ".sql", "utf8"));
      await admin.query(
        "GRANT USAGE ON SCHEMA " +
          scope +
          " TO " +
          scope +
          "; GRANT SELECT,INSERT ON port_parcel_candidates, port_inquiries, port_lead_activity TO " +
          scope,
      );
      vi.doMock("../db/index.js", () => ({ pool: app }));
      const { addParcel, addParcels, recordListing, overlayListings } =
        await import("./parcel-store.js");
      const buyer = randomUUID();
      await app.query(
        "INSERT INTO port_inquiries(id,role,payload) VALUES($1,'builder','unused')",
        [buyer],
      );
      await expect(
        app.query(
          "UPDATE port_parcel_candidates SET evidence='{}' WHERE false",
        ),
      ).rejects.toMatchObject({ code: "42501" });
      const source = {
        state: "FL",
        jurisdiction_id: "41",
        assessment_id: "example",
        evidence: { origin: "buyer_search" },
      };
      expect(
        (
          await Promise.all([addParcels([source]), addParcels([source])])
        ).sort(),
      ).toEqual([0, 1]);
      expect(await addParcel("FL", "41", "example", source.evidence)).toEqual({
        saved: false,
        duplicate: true,
      });
      const load = async () => {
        const rows = (
          await app.query("SELECT id,evidence FROM port_parcel_candidates")
        ).rows;
        await overlayListings(app, rows);
        return rows[0];
      };
      const parcel = await load();
      const attempts = await Promise.allSettled([
        recordListing(parcel, buyer, true),
        recordListing(parcel, buyer, true),
      ]);
      expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
      const listed = await load();
      expect(listed.evidence.listedAt).toBeTruthy();
      await recordListing(listed, buyer, false);
      expect((await load()).evidence.listedAt).toBeUndefined();
      expect(
        (await app.query("SELECT evidence FROM port_parcel_candidates")).rows[0]
          .evidence,
      ).toEqual(source.evidence);
      await expect(recordListing(parcel, buyer, true)).rejects.toThrow(
        /changed/,
      );
      await admin.query(
        "INSERT INTO port_parcel_candidates(id,state,jurisdiction_id,assessment_id,evidence) SELECT gen_random_uuid(),'IN','test',n::text,'{}' FROM generate_series(1,4999)n",
      );
      await expect(addParcel("FL", "41", "overflow", {})).rejects.toThrow(
        /capacity/,
      );
      expect(
        (
          await app.query(
            "SELECT count(*)::int AS total FROM port_parcel_candidates",
          )
        ).rows[0].total,
      ).toBe(5000);
    } finally {
      vi.doUnmock("../db/index.js");
      await app.end();
      try {
        await admin.query(
          "DROP SCHEMA IF EXISTS " +
            scope +
            " CASCADE; DROP ROLE IF EXISTS " +
            scope,
        );
      } finally {
        await admin.end();
      }
    }
  },
  20000,
);
