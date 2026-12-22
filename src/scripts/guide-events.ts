import { track } from "../lib/events";

function arrival() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches(".quick-answer, .prose h2, .prose h3, #tool, #wage-planner, #ledger, .wiki-entry, #relations")) {
    track("answer_arrival", { item_id: target.id, page_path: location.pathname });
  }
}
arrival();
window.addEventListener("hashchange", arrival);
const calculator = document.querySelector("[data-payroll-calculator]");
if (calculator) {
  calculator.addEventListener("change", () => track("calculator_use", { item_id: "payroll", action: "change" }));
  calculator.addEventListener("click", e => {
    const button = (e.target as Element).closest("button");
    if (button) track("calculator_use", { item_id: "payroll", action: button.hasAttribute("data-reset") ? "reset" : "control" });
  });
}
