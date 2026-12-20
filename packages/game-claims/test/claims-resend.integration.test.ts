import { describe, expect, it } from "vitest";

import { neverReceivedClaimReason } from "../src/service.ts";
import {
  chain,
  chainFailure,
  clock,
  lostSend,
  network,
  player,
  registerDatabase,
  service,
  startAndSign,
} from "./support/fixture.ts";

registerDatabase();

const minutes = (count: number) => count * 60_000;
const later = (count: number) => {
  clock.now = new Date(clock.now.getTime() + minutes(count));
};

async function sendLost() {
  const userId = await player();
  const { claim, signed } = await startAndSign(userId);
  lostSend.next = true;
  const sent = await service.submitSigned({
    claimId: claim.id,
    signed,
    userId,
  });
  if (!sent.ok) throw new Error("not sent");
  return { claim: sent.claim, userId };
}

describe("a claim sent without the network being seen to hold it", () => {
  it("says so, with the id of the transaction to follow", async () => {
    const { claim } = await sendLost();
    expect(claim).toMatchObject({
      state: "broadcast_unknown",
      unconfirmedSend: true,
    });
    expect(claim.transactionId).not.toBeNull();
  });

  it("is sent again when the network does not have it, and goes on to complete", async () => {
    const { claim, userId } = await sendLost();
    expect(await service.refresh(userId, claim.id)).toMatchObject({
      claim: {
        state: "broadcast_accepted",
        transactionId: claim.transactionId,
        unconfirmedSend: false,
      },
    });
    network.controls.advance(chain, 3);
    await service.refresh(userId, claim.id);
    expect(await service.refresh(userId, claim.id)).toMatchObject({
      claim: { state: "complete" },
    });
  });

  it("is told as a failure with the network's reason when the second send is refused", async () => {
    const { claim, userId } = await sendLost();
    network.controls.failNext(chain, "rejected");
    expect(await service.refresh(userId, claim.id)).toMatchObject({
      claim: {
        failureReason: "rejected by the simulated network",
        state: "broadcast_rejected",
        unconfirmedSend: false,
      },
    });
  });

  it("is given up after the hour any wait is called delayed, and the milestone can then be claimed again", async () => {
    lostSend.always = true;
    const { claim, userId } = await sendLost();
    await service.refresh(userId, claim.id);
    later(30);
    expect(await service.refresh(userId, claim.id)).toMatchObject({
      claim: { state: "broadcast_unknown" },
    });
    const blocked = await startAndSign(userId).catch(() => null);
    expect(blocked).toBeNull();
    later(31);
    expect(await service.refresh(userId, claim.id)).toMatchObject({
      claim: {
        failureReason: neverReceivedClaimReason,
        state: "broadcast_rejected",
      },
    });
    lostSend.always = false;
    const again = await startAndSign(userId);
    expect(again.claim.id).not.toBe(claim.id);
  });

  it("is not given up on the first look, however long the player was away", async () => {
    lostSend.always = true;
    const { claim, userId } = await sendLost();
    later(120);
    expect(await service.refresh(userId, claim.id)).toMatchObject({
      claim: {
        state: "broadcast_unknown",
        transactionId: claim.transactionId,
      },
    });
  });

  it("says a signed claim the network could not be reached for has not been seen to be sent", async () => {
    const userId = await player();
    const { claim, signed } = await startAndSign(userId);
    chainFailure.broadcast = true;
    await service.submitSigned({ claimId: claim.id, signed, userId });
    expect(await service.list(userId, claim.gameId)).toMatchObject([
      { state: "signed", transactionId: null, unconfirmedSend: true },
    ]);
  });

  it("is not moved for a player it does not belong to", async () => {
    const { claim } = await sendLost();
    expect(await service.refresh(await player(), claim.id)).toEqual({
      code: "not-found",
      ok: false,
    });
  });
});
