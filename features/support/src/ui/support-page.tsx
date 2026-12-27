import type { NavigationItem } from "@frostbite/plugin-kit/navigation";
import {
  AppShell,
  CopyButton,
  SectionBlock,
  Tile,
  TileGrid,
} from "@repo/ui/arcade";

import { supportPerks, supportWords } from "../domain/copy.ts";
import { CoinHero } from "./coin-hero.tsx";

export function SupportPage({
  address,
  navigation,
}: {
  readonly address: string;
  readonly navigation: readonly NavigationItem[];
}) {
  return (
    <AppShell homeHref="/" navigation={navigation}>
      <CoinHero />
      <div className="support-body">
        <section className="support-slot">
          <h2>{supportWords.slotHeading}</h2>
          <p className="support-slot__label">{supportWords.addressLabel}</p>
          <code className="support-slot__address">{address}</code>
          <CopyButton text={address} words={supportWords} />
          <p className="support-slot__warning">{supportWords.warning}</p>
        </section>
        <SectionBlock title={supportWords.perksHeading}>
          <TileGrid>
            {supportPerks.map(({ text, title }) => (
              <Tile key={title} title={title}>
                <p>{text}</p>
              </Tile>
            ))}
          </TileGrid>
        </SectionBlock>
      </div>
    </AppShell>
  );
}
