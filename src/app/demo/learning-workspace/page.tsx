import type { Metadata } from "next";
import SyntheticLearningJourney from "./learning-journey";

export const metadata: Metadata = {
  title: "UDA Learn journey prototype — fictional only",
  description: "A fictional demonstration of UDA learner submission and supervised mentor feedback. No accounts or real progress.",
  robots: { index:false, follow:false },
};

export default function LearningWorkspaceDemo() {
  return <SyntheticLearningJourney />;
}
