// node bin/send_draw.js <test_participants.json> <--dry-run (optional)>

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { sendDraw } from "../lib/draw_mailer.js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");

const projectDir = join(import.meta.dirname, "..");
const participantsPath =
  args.find((arg) => !arg.startsWith("--")) ??
  `${projectDir}/config/participants.json`;

const year = new Date().getFullYear();
const drawPath = participantsPath.replace(/\.json$/, `.${year}.draw.json`);

process.loadEnvFile(`${projectDir}/.env`);

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const notPermittedPath = `${projectDir}/config/not_permitted.json`;
const notPermitted = existsSync(notPermittedPath)
  ? readJson(notPermittedPath)
  : {};

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});

const { failed } = await sendDraw({
  participants: readJson(participantsPath),
  notPermitted,
  drawPath,
  transporter,
  from: { name: "Rhodes Gift Exchange", address: process.env.GMAIL_USER },
  year,
  dryRun,
});

process.exitCode = failed.length > 0 ? 1 : 0;
