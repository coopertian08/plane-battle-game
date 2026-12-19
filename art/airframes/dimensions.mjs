import { fleet } from "../../app/flight/models.js";
import { plans } from "../../app/flight/warbirds.js";
import { writeFileSync } from "node:fs";
writeFileSync(
  new URL("./fleet.json", import.meta.url),
  JSON.stringify(
    Object.entries(fleet).map(
      ([n, [length, span, , , , motors, fins, layout]]) => ({
        name: n,
        length,
        span,
        motors,
        fins,
        layout,
        plan: plans[n],
      }),
    ),
    null,
    2,
  ),
);
