package tech.goksi.vdv.signup;

/** Distinct activists signed up across one action's shifts. */
public record ActionSignupCount(long actionId, long count) {}
