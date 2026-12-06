import Link from "next/link";
import { courses } from "@/app/learn/course-units";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import UnitProgressForm from "./unit-progress-form";

type Saved = {pathway_key:string;unit_key:string;status:string;revision:number};

export default async function OwnCourseProgress({ userId }:{userId:string}) {
  const supabase=await createSupabaseServerClient();
  const {data,error}=await supabase.from("learner_unit_progress")
    .select("pathway_key,unit_key,status,revision")
    .eq("user_id",userId);
  if(error) {
    // Do not reveal SQL identifiers or database messages on a member page.
    return <section aria-label="Saved learning progress">
      <h2>Saved learning progress</h2>
      <p role="status">Your progress could not be loaded. No progress was changed. Please try again later.</p>
    </section>;
  }
  const rows=(data??[]) as Saved[];
  return <section aria-labelledby="member-learning-heading">
    <h2 id="member-learning-heading">Your saved learning progress</h2>
    <p>This is your personal, self-recorded lesson checklist stored with your UDA account. It is not a mentor assessment, professional qualification or verified competency.</p>
    {courses.map(course=><section key={course.pathway} aria-labelledby={`member-course-${course.pathway}`}>
      <h3 id={`member-course-${course.pathway}`}>{course.name}</h3>
      <p><Link href={`/learn/${course.pathway}/course`}>Read the free course</Link></p>
      <ol>
        {[
          {slug:"intro",title:"Unit 1 — Start from zero"},
          ...course.units.map(unit=>({slug:unit.slug,title:unit.title})),
        ].map(unit=>{
          const row=rows.find(record=>record.pathway_key===course.pathway && record.unit_key===unit.slug);
          const status=row?.status==="completed"?"completed":row?.status==="in_progress"?"in_progress":"not_started";
          return <li key={unit.slug}>
            <strong>{unit.title}</strong>
            {" · "}
            <Link href={unit.slug === "intro"
              ? `/learn/${course.pathway}/guide`
              : `/learn/${course.pathway}/course/${unit.slug}`}>Open this lesson</Link>
            <UnitProgressForm key={row?.revision??"new"} pathway={course.pathway} unit={unit.slug}
              current={status} revision={row?.revision??null}/>
          </li>;
        })}
      </ol>
    </section>)}
  </section>;
}
