import type { NavigationItem } from "@frostbite/plugin-kit/navigation";
import { CopyButton, PageFrame } from "@repo/ui/arcade";

import { supportWords } from "../domain/copy.ts";

export function SupportPage({
  address,
  navigation,
}: {
  readonly address: string;
  readonly navigation: readonly NavigationItem[];
}) {
  return (
    <PageFrame
      eyebrow={supportWords.eyebrow}
      heading={supportWords.heading}
      intro={supportWords.intro}
      navigation={navigation}
    >
      <div className="support-address">
        <h2>{supportWords.addressLabel}</h2>
        <code className="support-address__value">{address}</code>
        <CopyButton text={address} words={supportWords} />
        <p>{supportWords.warning}</p>
      </div>
    </PageFrame>
  );
}
