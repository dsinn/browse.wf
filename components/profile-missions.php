<?php
// The Missions tab of the profile page: the filters, then a table with a row for each node. `mission-filters.ts`
// fills in the filters, and profile.ts and `mission-extras.ts` the rows. The columns up to High Score are from the
// profile data or derived from it, and the columns after are the node's static details. The details that matter least
// are hidden on narrower screens, and `mission-extras.ts` gives the cells the same classes as these headers.
?>
	<div id="mission-filters" class="mb-2 d-none"></div>
	<div class="mission-table-wrapper">
		<table class="table table-hover table-sort sticky-header">
			<thead>
				<tr>
					<th class="data-sort">Location</th>
					<th class="numeric-sort order-by-desc text-end">Completions</th>
					<th class="text-center" aria-label="Steel Path">
						<span class="d-none d-lg-inline">Steel Path</span>
						<span class="mission-short-header d-lg-none" tabindex="0" data-bs-toggle="tooltip" data-bs-title="Steel Path">SP</span>
					</th>
					<th>Note</th>
					<th class="data-sort numeric-sort order-by-desc text-end">High Score</th>
					<th class="data-sort numeric-sort d-none d-md-table-cell text-center">Region</th>
					<th class="data-sort d-none d-lg-table-cell text-center">Faction</th>
					<th class="data-sort d-none d-md-table-cell text-center">Mission Type</th>
					<th class="data-sort numeric-sort order-by-desc d-none d-xxl-table-cell text-center">Level</th>
					<th class="data-sort numeric-sort order-by-desc d-none d-xxl-table-cell text-end">Mastery Exp</th>
					<th class="data-sort d-none d-xl-table-cell">Tileset</th>
					<th class="data-sort numeric-sort order-by-desc d-none d-xl-table-cell text-center">Dark Sector</th>
				</tr>
			</thead>
			<tbody></tbody>
		</table>
	</div>
