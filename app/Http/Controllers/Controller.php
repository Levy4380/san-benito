<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\Pagination\Paginator;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

abstract class Controller
{
    use AuthorizesRequests;

    /**
     * JSON page for the pickers that load more results on demand (d90): `{ <key>: [...], next_page: int|null }`.
     *
     * @return array<string, mixed>
     */
    protected function pageJson(string $key, Paginator $page): array
    {
        return [
            $key => array_values($page->items()),
            'next_page' => $page->hasMorePages() ? $page->currentPage() + 1 : null,
        ];
    }
}
