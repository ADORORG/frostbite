import { parseSupportEnvironment } from "@repo/config/support";

// Where donations go, or null when the deployment takes none: then there is no support page and no link to one.
export const supportAddress = parseSupportEnvironment(process.env);
