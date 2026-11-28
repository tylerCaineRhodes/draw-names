import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { composeEmail, sendDraw } from "../lib/draw_mailer.js";

const participants = {
  dan: "dan@example.com",
  tyler: "tyler@example.com",
  steve: "steve@yahoo.com",
  karen: "karen@yahoo.com",
};

const readDraw = (path) => JSON.parse(readFileSync(path, "utf8"));

function fakeTransporter({ failFor = [], verifyError } = {}) {
  const sentMail = [];
  return {
    sentMail,
    verify: async () => {
      if (verifyError) {
        throw verifyError;
      }
    },
    sendMail: async (mail) => {
      if (failFor.includes(mail.to)) {
        throw new Error("simulated outage");
      }
      sentMail.push(mail);
    },
  };
}

let drawPath;

beforeEach((t) => {
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", () => {});
  drawPath = join(mkdtempSync(join(tmpdir(), "draw-names-")), "draw.json");
});

const run = (transporter, options = {}) =>
  sendDraw({
    participants,
    drawPath,
    transporter,
    from: "santa@example.com",
    year: 2026,
    ...options,
  });

test("emails every participant the name they drew", async () => {
  const transporter = fakeTransporter();

  const { failed } = await run(transporter);
  const { assignments } = readDraw(drawPath);

  assert.deepEqual(failed, []);
  assert.equal(transporter.sentMail.length, 4);

  for (const [giver, receiver] of Object.entries(assignments)) {
    const mail = transporter.sentMail.find(
      ({ to }) => to === participants[giver],
    );
    assert.match(mail.text, new RegExp(`You drew ${receiver}`, "i"));
    assert.equal(mail.from, "santa@example.com");
  }
});

test("saves the draw before sending anything", async () => {
  const transporter = fakeTransporter();
  transporter.sendMail = async () => {
    assert.ok(existsSync(drawPath));
  };

  await run(transporter);
});

test("records each successful send", async () => {
  await run(fakeTransporter());

  assert.deepEqual(readDraw(drawPath).sent.sort(), Object.keys(participants).sort());
});

test("retrying only emails the people who failed, with the same draw", async () => {
  const outage = fakeTransporter({
    failFor: ["steve@yahoo.com", "karen@yahoo.com"],
  });
  const firstRun = await run(outage);
  const assignmentsAfterOutage = readDraw(drawPath).assignments;

  const retry = fakeTransporter();
  const secondRun = await run(retry);

  assert.deepEqual(firstRun.failed.sort(), ["karen", "steve"]);
  assert.deepEqual(
    retry.sentMail.map(({ to }) => to).sort(),
    ["karen@yahoo.com", "steve@yahoo.com"],
  );
  assert.deepEqual(secondRun.failed, []);
  assert.deepEqual(readDraw(drawPath).assignments, assignmentsAfterOutage);
});

test("running again after everyone was emailed sends nothing", async () => {
  await run(fakeTransporter());

  const rerun = fakeTransporter();
  await run(rerun);

  assert.equal(rerun.sentMail.length, 0);
});

test("refuses to reuse a draw made for different participants", async () => {
  await run(fakeTransporter({ failFor: ["dan@example.com"] }));
  const { dan, ...withoutDan } = participants;

  const transporter = fakeTransporter();
  await assert.rejects(
    run(transporter, { participants: withoutDan }),
    /different set of participants/,
  );
  assert.equal(transporter.sentMail.length, 0);
});

test("a bad login sends nothing and keeps the draw for the retry", async () => {
  const badLogin = fakeTransporter({ verifyError: new Error("Invalid login") });

  await assert.rejects(run(badLogin), /Invalid login/);
  const savedAssignments = readDraw(drawPath).assignments;

  const retry = fakeTransporter();
  await run(retry);

  assert.equal(badLogin.sentMail.length, 0);
  assert.equal(retry.sentMail.length, 4);
  assert.deepEqual(readDraw(drawPath).assignments, savedAssignments);
});

test("a dry run neither saves the draw nor sends email", async () => {
  const transporter = fakeTransporter();

  await run(transporter, { dryRun: true });

  assert.equal(existsSync(drawPath), false);
  assert.equal(transporter.sentMail.length, 0);
});

test("respects the not-permitted rules", async () => {
  const notPermitted = { steve: ["karen"], karen: ["steve"] };

  for (let attempt = 0; attempt < 50; attempt++) {
    drawPath = join(mkdtempSync(join(tmpdir(), "draw-names-")), "draw.json");
    await run(fakeTransporter(), { notPermitted });

    const { assignments } = readDraw(drawPath);
    assert.notEqual(assignments.steve, "karen");
    assert.notEqual(assignments.karen, "steve");
  }
});

test("the email greets the giver and names who they drew", () => {
  const { subject, text } = composeEmail("dan", "karen", 2026);

  assert.equal(subject, "Your 2026 family gift exchange name");
  assert.match(text, /^Hi Dan,/);
  assert.match(text, /You drew Karen!/);
});
