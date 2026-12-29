import {
  createFollower,
  neverReceivedReason as neverSent,
} from "@frostbite/chain/follower";
import { moveTo, type SignedTransaction } from "@frostbite/shared/chain";

import { completing } from "./completion.ts";
import { drawingProblem } from "./held-drawing.ts";
import { refOf } from "./plan.ts";
import { recordCreated } from "./record.ts";
import { startStep } from "./start.ts";
import { stepViewerFor } from "./steps.ts";
import type {
  AdminChainPorts,
  GameAdminDependencies,
  GameStatus,
  RefreshStepResult,
  StepChange,
  StoredStep,
  SubmitStepResult,
} from "./types.ts";

// What a step that never reached the network says when it is given up.
export const neverReceivedReason = `${neverSent} Start the step again.`;

export function createGameAdminService(dependencies: GameAdminDependencies) {
  const { clock, ports, repository } = dependencies;
  const viewer = stepViewerFor(dependencies);
  const follower = createFollower<StoredStep, StepChange, AdminChainPorts>({
    clock,
    delay: dependencies.delay,
    get: (id) => repository.get(id),
    neverReceived: neverReceivedReason,
    // What the chain says the step created is kept with it, to be recorded when the step completes.
    observed: ({ created }) =>
      created === undefined ? {} : { createdContracts: created },
    ports,
    update: (id, decide) => repository.update(id, decide),
  });

  return {
    // Staff ask to take a step on a game, with the wallet they will sign with. The answer is the step in progress if there is
    // one, or a new one with the transaction built and the summary to show.
    start: (input: Parameters<typeof startStep>[1]) =>
      startStep(dependencies, input),

    // Staff signed what they were shown. It is checked against what was built, kept with who sent it, and sent to the network.
    // Sending the same signed step again returns the step as it is; a different one is refused.
    async submitSigned(input: {
      readonly signed: SignedTransaction;
      readonly staffId: string;
      readonly stepId: string;
    }): Promise<SubmitStepResult> {
      const result = await follower.submit({
        id: input.stepId,
        signed: input.signed,
        submittedBy: input.staffId,
      });
      return result.ok
        ? { ok: true, step: await viewer.one(result.record) }
        : result;
    },

    // Staff enter where a game's contract was made, when the platform could not read it. See `record.ts`.
    recordCreated: (input: Parameters<typeof recordCreated>[1]) =>
      recordCreated(dependencies, input),

    // Looks at the chain once and moves the step as far as the evidence allows. It is safe to call as often as wanted. A step is
    // complete when the network confirms it: the observer reports confirmed only once the indexer has run the call.
    async refresh(stepId: string): Promise<RefreshStepResult> {
      const result = await follower.refresh(stepId, async (step, chain) => {
        // A definition is complete only when the contract holds the drawing that was signed.
        const problem = await drawingProblem(step, chain);
        return problem === null ? completing : moveTo("confirmed", problem);
      });
      return result.ok
        ? { ok: true, step: await viewer.one(result.record) }
        : result;
    },

    // A game's steps, or (with null) the steps that published templates, oldest first.
    async list(gameId: string | null) {
      return viewer.many(await repository.list(gameId));
    },

    // Whether a game has its contract yet (and how large a drawing it accepts), and whether the two templates it is made from are
    // published, which is all that is needed to create it. Null for a game the service does not administer.
    async status(gameId: string): Promise<GameStatus | null> {
      const game = await dependencies.game(gameId);
      if (game === null) return null;
      const { gameTemplate, collectibleTemplate } = dependencies.rewards;
      const published = await Promise.all(
        [gameTemplate, collectibleTemplate].map((template) =>
          dependencies.contracts.publishedTemplate(game.chain, refOf(template)),
        ),
      );
      return {
        contract:
          game.contract === null
            ? null
            : {
                address: game.contract.id,
                maxDrawingBytes: Number(game.maxDrawingBytes),
              },
        drawingCeiling: Number(dependencies.rewards.maxDrawingBytes),
        templatesReady: published.every((template) => template !== null),
      };
    },

    // The templates published on the rewards chain.
    templates: () =>
      dependencies.contracts.publishedTemplates(dependencies.rewards.chain),
  };
}

export type GameAdminService = ReturnType<typeof createGameAdminService>;
