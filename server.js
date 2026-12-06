import "dotenv/config";
import express from "express";
import cors from "cors";
import api from "./routes/api.js";
import { addEvent } from "./services/store.js";

const app = express();
const port = Number(process.env.PORT || 4000);
app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use(express.json({ limit: "100kb" }));
app.use((err, _req, res, next) => {
  if (err instanceof SyntaxError && "body" in err) return res.status(400).json({ error: "Malformed JSON request body." });
  next(err);
});
app.use("/api", api);
app.use((_req, res) => res.status(404).json({ error: "Endpoint not found." }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});
app.listen(port, () => {
  addEvent("server_started", `Backend listening on port ${port}.`, "system");
  console.log(`Landslide monitoring API running at http://localhost:${port}`);
});
