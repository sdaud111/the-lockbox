import { describe, it, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { errorHandler, notFound } from "../middleware/errorHandler.js";

function buildApp(register) {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  register(app);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

describe("errorHandler", () => {
  afterEach(() => mock.restoreAll());

  it("returns a generic 500 for thrown errors and logs details server-side", async () => {
    const log = mock.method(console, "error", () => {});
    const app = buildApp((a) =>
      a.get("/boom", () => {
        throw new Error("db password is hunter2");
      }),
    );

    const res = await request(app).get("/boom");

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
    assert.doesNotMatch(res.text, /hunter2|at .*\.js/);
    assert.equal(log.mock.callCount(), 1);
    assert.match(log.mock.calls[0].arguments[0].message, /hunter2/);
  });

  it("handles rejected promises from async handlers (Express 5)", async () => {
    mock.method(console, "error", () => {});
    const app = buildApp((a) =>
      a.get("/async", async () => {
        throw new Error("secret detail");
      }),
    );

    const res = await request(app).get("/async");

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
  });

  it("keeps 4xx statuses but replaces the message with the status text", async () => {
    const log = mock.method(console, "error", () => {});
    const app = buildApp((a) =>
      a.get("/bad", () => {
        const err = new Error("internal validation detail");
        err.status = 400;
        throw err;
      }),
    );

    const res = await request(app).get("/bad");

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Bad Request" });
    assert.equal(log.mock.callCount(), 0);
  });

  it("treats non-error status codes as 500", async () => {
    mock.method(console, "error", () => {});
    const app = buildApp((a) =>
      a.get("/weird", () => {
        const err = new Error("odd");
        err.status = 302;
        throw err;
      }),
    );

    const res = await request(app).get("/weird");

    assert.equal(res.status, 500);
  });

  it("returns 400 for malformed JSON without echoing the body", async () => {
    const app = buildApp((a) =>
      a.post("/echo", (req, res) => res.json(req.body)),
    );

    const res = await request(app)
      .post("/echo")
      .set("Content-Type", "application/json")
      .send('{"leak": "SECRET_INPUT",');

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: "Bad Request" });
    assert.doesNotMatch(res.text, /SECRET_INPUT/);
  });

  it("returns 413 for bodies over the JSON size limit", async () => {
    const app = buildApp((a) =>
      a.post("/echo", (req, res) => res.json(req.body)),
    );

    const res = await request(app)
      .post("/echo")
      .send({ data: "x".repeat(2048) });

    assert.equal(res.status, 413);
    assert.deepEqual(res.body, { error: "Payload Too Large" });
  });

  it("delegates to Express when the response has already started", async () => {
    mock.method(console, "error", () => {});
    const app = buildApp((a) =>
      a.get("/partial", (req, res, next) => {
        res.write("partial");
        next(new Error("late failure"));
      }),
    );

    // Express's default handler destroys the socket; the client sees an error
    // or a truncated response, never a JSON body appended to the stream.
    const res = await request(app)
      .get("/partial")
      .catch((err) => err);
    assert.doesNotMatch(res.text ?? "", /Internal server error/);
  });

  it("notFound returns a JSON 404", async () => {
    const res = await request(buildApp(() => {})).get("/nope");

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
  });
});
