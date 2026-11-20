"use client";

import { useActionState } from "react";
import { updateOwnUsername, type UsernameActionState } from "./update-profile";

const initial: UsernameActionState = {status:"idle",message:""};

export default function UsernameSettings({ username }: { username: string }) {
  const [state, action, pending] = useActionState(updateOwnUsername, initial);
  return (
    <section aria-labelledby="profile-settings-heading" style={{marginTop:"2rem"}}>
      <h2 id="profile-settings-heading">Your profile settings</h2>
      <p>Your username is used to identify you within UDA. Do not use your full name or other personal details as a username.</p>
      <form action={action} style={{display:"grid",gap:"0.8rem",maxWidth:440}}>
        <label htmlFor="profile-username">Username</label>
        <input id="profile-username" name="username" type="text" minLength={3} maxLength={30}
          pattern="[a-z][a-z0-9_]{2,29}" required defaultValue={username} autoComplete="off"
          aria-describedby="profile-username-help"
          style={{padding:".8rem",border:"1px solid #94a3b8",borderRadius:6}} />
        <p id="profile-username-help">3–30 characters. Lowercase letters, numbers and underscores only; start with a letter. Username availability is checked when saved.</p>
        <button type="submit" disabled={pending}
          style={{padding:".85rem",background:"#10253D",color:"white",borderRadius:6,minHeight:44}}>
          {pending ? "Saving username…" : "Save username"}
        </button>
        {state.message && <p role="status" aria-live="polite">{state.message}</p>}
      </form>
    </section>
  );
}
