import type { IntlShape } from "react-intl";

const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "_");

export function findingText(intl: IntlShape, value: string) {
  const id = "finding_" + key(value);
  return intl.messages[id]
    ? intl.formatMessage({ id })
    : value.replace(/_/g, " ");
}

export function eventText(intl: IntlShape, value: string) {
  return value
    .split(" · ")
    .map((part) => {
      const id = "event_" + key(part);
      return intl.messages[id] ? intl.formatMessage({ id }) : part;
    })
    .join(" · ");
}
