import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ["nl", "en", "cz", "de", "uk", "nb", "ar"],

  // Used when no locale matches
  defaultLocale: "nl",
});
