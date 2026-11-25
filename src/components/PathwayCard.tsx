import { Italic } from "lucide-react";
import Link from "next/link";

interface PathwayCardProps {
    title: string;
    courseName: string;
    introduction: string;
    slug: string;
}

export default function PathwayCard({ title, courseName, introduction, slug }: PathwayCardProps) {
    return (
        <article className="card">
            <h3>{title}</h3>
            <p>{introduction}</p>
            <p><strong>Full Course: </strong>{courseName}</p>
            <p><strong>Four units: </strong>Begin with the fundamentals, then progress to practical follow up units, each including a hands-on project.</p>
            <p><Link href = {`/learn/${slug}/course`}>Explore the full four-unit course</Link></p>
            <p><Link href = {`/learn/${slug}/guide`}>Start the full beginner lesson</Link></p>
        </article>
    );
}