import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decryptZoomAppContext,
  encryptZoomAppContextForTest,
  isZoomHostContext,
} from "../zoom-context";
import {
  calculateReviewXp,
  calculateVoteXp,
  computeNextRoundState,
  generateRoomCode,
  normalizeRoomCode,
} from "../game-rules";
import {
  hashParticipantToken,
  signHostToken,
  verifyHostToken,
} from "../host-auth";
import {
  createZoomValidationResponse,
  verifyZoomWebhookSignature,
} from "../zoom-webhook";

describe("Zoom App Context AES-256-GCM", () => {
  const secret = "test-zoom-client-secret-32-chars!!";

  it("decrypts a valid payload and detects host role", () => {
    const header = encryptZoomAppContextForTest(
      {
        uid: "host-user-1",
        mid: "meeting-uuid-123",
        role: "host",
        typ: "meeting",
        exp: Date.now() + 60_000,
      },
      secret
    );

    const decoded = decryptZoomAppContext(header, secret);
    assert.equal(decoded.mid, "meeting-uuid-123");
    assert.equal(isZoomHostContext(decoded), true);
  });

  it("identifies attendee / guest as non-host", () => {
    const header = encryptZoomAppContextForTest(
      {
        mid: "meeting-uuid-123",
        role: "attendee",
        typ: "webinar",
        exp: Math.floor((Date.now() + 60_000) / 1000),
      },
      secret
    );

    const decoded = decryptZoomAppContext(header, secret);
    assert.equal(isZoomHostContext(decoded), false);
  });

  it("rejects tampered auth tag / wrong secret", () => {
    const header = encryptZoomAppContextForTest(
      { mid: "m1", exp: Date.now() + 60_000 },
      secret
    );
    assert.throws(() => decryptZoomAppContext(header, "wrong-secret"));
  });

  it("rejects expired context", () => {
    const header = encryptZoomAppContextForTest(
      { mid: "m1", exp: Date.now() - 10_000 },
      secret
    );
    assert.throws(() => decryptZoomAppContext(header, secret), /expirado/);
  });
});

describe("Game rules & state machine", () => {
  it("transitions phases in exact order until finished", () => {
    assert.deepEqual(computeNextRoundState("lobby", 0, 3, "open"), {
      phase: "open",
      currentRound: 0,
      rotateNonce: false,
    });
    assert.deepEqual(computeNextRoundState("open", 0, 3, "close"), {
      phase: "closed",
      currentRound: 0,
      rotateNonce: false,
    });
    assert.deepEqual(computeNextRoundState("closed", 0, 3, "reveal"), {
      phase: "reveal",
      currentRound: 0,
      rotateNonce: false,
    });
    assert.deepEqual(computeNextRoundState("reveal", 0, 3, "next"), {
      phase: "lobby",
      currentRound: 1,
      rotateNonce: false,
    });
    assert.deepEqual(computeNextRoundState("reveal", 2, 3, "next"), {
      phase: "finished",
      currentRound: 2,
      rotateNonce: false,
    });
    assert.equal(computeNextRoundState("lobby", 0, 3, "reveal"), null);
  });

  it("supports reset from any phase and rotates nonce", () => {
    assert.deepEqual(computeNextRoundState("finished", 2, 3, "reset"), {
      phase: "lobby",
      currentRound: 0,
      rotateNonce: true,
    });
  });

  it("calculates consistent XP for votes and reviews", () => {
    assert.equal(calculateVoteXp("", ""), 40);
    assert.equal(calculateVoteXp("Corta", "Corta"), 40);
    assert.equal(
      calculateVoteXp("Ruptura con volumen confirmado", "Corta"),
      60
    );
    assert.equal(
      calculateVoteXp(
        "Ruptura con volumen confirmado",
        "Pierde el soporte anterior en cierre"
      ),
      80
    );
    assert.equal(calculateReviewXp("ok"), 0);
    assert.equal(calculateReviewXp("Esperar confirmación"), 20);
  });

  it("generates and normalizes clean room codes", () => {
    const code = generateRoomCode();
    assert.match(code, /^[A-Z0-9]{6}$/);
    assert.equal(normalizeRoomCode(" geny-01 "), "GENY01");
  });
});

describe("Host token signing & participant hashing", () => {
  it("signs and verifies valid host tokens", () => {
    process.env.HOST_PIN = "unit-test-pin-123";
    const token = signHostToken({ role: "host", via: "zoom", roomCode: "ABC123" });
    const verified = verifyHostToken(token, "ABC123");
    assert.ok(verified);
    assert.equal(verified?.via, "zoom");
    assert.equal(verifyHostToken(token, "OTHER1"), null);
    assert.equal(verifyHostToken(`${token}tamper`, "ABC123"), null);
  });

  it("hashes participant tokens deterministically", () => {
    const h1 = hashParticipantToken("abc");
    const h2 = hashParticipantToken("abc");
    assert.equal(h1, h2);
    assert.equal(h1.length, 64);
  });
});

describe("Zoom webhook validation & signature", () => {
  const webhookSecret = "zoom-webhook-secret-token-xyz";

  it("generates CRC encryptedToken for endpoint.url_validation", () => {
    const res = createZoomValidationResponse("plain-abc-123", webhookSecret);
    assert.equal(res.plainToken, "plain-abc-123");
    assert.equal(res.encryptedToken.length, 64);
  });

  it("verifies valid webhook signature and rejects tampering, wrong secret, and expired timestamps", () => {
    const nowMs = 1_700_000_000_000;
    const timestamp = String(Math.floor(nowMs / 1000));
    const rawBody = JSON.stringify({ event: "app_deauthorized", payload: { user_id: "u1" } });
    const sig = `v0=${createHmac("sha256", webhookSecret)
      .update(`v0:${timestamp}:${rawBody}`)
      .digest("hex")}`;

    assert.equal(
      verifyZoomWebhookSignature({
        rawBody,
        timestamp,
        signature: sig,
        secretToken: webhookSecret,
        nowMs,
      }),
      true
    );

    assert.equal(
      verifyZoomWebhookSignature({
        rawBody: `${rawBody} `,
        timestamp,
        signature: sig,
        secretToken: webhookSecret,
        nowMs,
      }),
      false
    );

    assert.equal(
      verifyZoomWebhookSignature({
        rawBody,
        timestamp,
        signature: sig,
        secretToken: "wrong-secret",
        nowMs,
      }),
      false
    );

    assert.equal(
      verifyZoomWebhookSignature({
        rawBody,
        timestamp: String(Math.floor((nowMs - 10 * 60 * 1000) / 1000)),
        signature: sig,
        secretToken: webhookSecret,
        nowMs,
      }),
      false
    );
  });
});
