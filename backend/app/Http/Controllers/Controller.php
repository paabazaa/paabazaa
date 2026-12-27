<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\User;
use Illuminate\Http\Request;

abstract class Controller
{
    /** The signed-in user on a route that has no auth middleware (public pages that behave differently when signed in). */
    protected function viewer(): ?User
    {
        return auth('sanctum')->user();
    }

    /** Only the course's own instructor or an administrator may see a course that is not published. */
    protected function canSeeUnpublished(Course $course): bool
    {
        $user = $this->viewer();

        return $user !== null && ($user->id === $course->instructor_id || $user->isAdmin());
    }

    /** A page size that is always a whole number between 1 and $max, whatever the client sends ("-1", "0", "abc", "1e9"). */
    protected function perPage(Request $request, int $default = 12, int $max = 50, string $key = 'per_page'): int
    {
        $value = filter_var($request->query($key, $default), FILTER_VALIDATE_INT);

        return max(1, min($value === false ? $default : $value, $max));
    }
}
