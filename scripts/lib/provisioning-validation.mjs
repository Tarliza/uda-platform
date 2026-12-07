// Pure, dependency-free checks for controlled pending-profile provisioning.
// Auth creation, membership activation, and age verification are NOT included.
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const usernamePattern = /^[a-z][a-z0-9_]{2,29}$/;

export function parseProvisioningArgs(args) {
  let uid;
  let username;
  let apply = false;
  let production = false;
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--uid" && !uid) {
      uid = args[++i];
    } else if (flag === "--username" && !username) {
      username = args[++i];
    } else if (flag === "--apply" && !apply) {
      apply = true;
    } else if (flag === "--production" && !production) {
      production = true;
    } else {
      throw new Error("Invalid arguments. See docs/development/trusted-provisioning.md.");
    }
  }
  if (!uid || !uuidPattern.test(uid)) {
    throw new Error("A valid Auth user UUID is required via --uid.");
  }
  if (!username || !usernamePattern.test(username)) {
    throw new Error("Username must match ^[a-z][a-z0-9_]{2,29}$.");
  }
  if (!production && !username.startsWith("uda_test_")) {
    throw new Error("Only uda_test_ usernames may be provisioned in this phase.");
  }
  if (production && username.startsWith("uda_test_")) {
    throw new Error("Production usernames cannot use the uda_test_ prefix.");
  }
  return { uid, username, apply, production };
}

export function candidateIsEligible(user, expectedUid) {
  return Boolean(
    user &&
    user.id === expectedUid &&
    user.email &&
    user.email_confirmed_at &&
    !user.is_anonymous
  );
}
