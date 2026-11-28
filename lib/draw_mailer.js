import { existsSync, readFileSync, writeFileSync } from "node:fs";
import NameDrawer from "./draw_names.js";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const writeJson = (path, data) =>
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

const capitalize = (name) => name.charAt(0).toUpperCase() + name.slice(1);

export function composeEmail(giver, receiver, year) {
  const text = `Hi ${capitalize(giver)},

Names for the ${year} family gift exchange have been drawn. You drew ${capitalize(receiver)}!

The draw was done automatically, so nobody else knows who you got. Please keep it a secret until we exchange gifts.

If this email landed in your spam folder, marking it as "Not spam" will help next year's email arrive safely.

Happy holidays,
Rhodes Gift Exchange`;

  return {
    subject: `Your ${year} family gift exchange name`,
    text,
  };
}

function loadOrCreateDraw({ drawPath, participants, notPermitted, dryRun }) {
  if (existsSync(drawPath)) {
    const draw = readJson(drawPath);
    const drawnNames = Object.keys(draw.assignments).sort().join();
    const currentNames = Object.keys(participants).sort().join();
    if (drawnNames !== currentNames) {
      throw new Error(
        `${drawPath} was drawn for a different set of participants. Delete it to draw again.`,
      );
    }
    return draw;
  }

  const assignments = new NameDrawer(
    Object.keys(participants),
    notPermitted,
  ).assignNames();

  const draw = {
    assignments,
    sent: [],
  };

  if (!dryRun) {
    writeJson(drawPath, draw);
  }

  return draw;
}

export async function sendDraw({
  participants,
  notPermitted = {},
  drawPath,
  transporter,
  from,
  year,
  dryRun = false,
}) {
  const draw = loadOrCreateDraw({
    drawPath,
    participants,
    notPermitted,
    dryRun,
  });

  const unsent = Object.entries(draw.assignments).filter(
    ([giver]) => !draw.sent.includes(giver),
  );

  if (unsent.length === 0) {
    console.log(`Everyone has already been emailed for ${year}.`);
    return { failed: [] };
  }

  if (!dryRun) {
    await transporter.verify();
  }

  const failed = [];

  for (const [giver, receiver] of unsent) {
    const to = participants[giver];

    if (dryRun) {
      console.log(`Would email ${giver} at ${to}`);
      continue;
    }

    try {
      await transporter.sendMail({
        from,
        to,
        ...composeEmail(giver, receiver, year),
      });

      draw.sent.push(giver);
      writeJson(drawPath, draw);

      console.log(`Emailed ${giver} at ${to}`);
    } catch (error) {
      failed.push(giver);
      console.error(`Failed to email ${giver} at ${to}: ${error.message}`);
    }
  }

  if (failed.length > 0) {
    console.error(
      `Not yet emailed: ${failed.join(", ")}. Run again to retry only these.`,
    );
  }

  return { failed };
}
