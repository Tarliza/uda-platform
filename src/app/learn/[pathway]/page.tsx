import { notFound, redirect } from "next/navigation";
import { beginnerGuides } from "../beginner-guides";

type Props = { params: Promise<{ pathway: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return beginnerGuides.map(({ slug }) => ({ pathway: slug }));
}

// Existing pathway links now lead to the full lesson, not the old short exercise.
export default async function PathwayPage({ params }: Props) {
  const { pathway } = await params;
  if (!beginnerGuides.some(({ slug }) => slug === pathway)) notFound();
  redirect(`/learn/${pathway}/guide`);
}
