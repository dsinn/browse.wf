<?php
// The Missions tab of the profile page: a table with a row for each node. profile.ts and `mission-extras.ts` fill in
// the rows. The columns up to Dark Sector are the node's details, and the ones after them are the profile's.
?>
	<div class="table-responsive-lg">
		<table class="table table-hover table-sort sticky-header">
			<thead>
				<tr>
					<th class="data-sort">Node</th>
					<th class="data-sort numeric-sort text-center">System</th>
					<th class="data-sort text-center">Faction</th>
					<th class="data-sort text-center">Mission Type</th>
					<th class="data-sort numeric-sort order-by-desc text-center">Level</th>
					<th class="data-sort numeric-sort order-by-desc text-end">Mastery Exp</th>
					<th class="data-sort">Tileset</th>
					<th class="data-sort numeric-sort order-by-desc text-center">Dark Sector</th>
					<th class="numeric-sort order-by-desc text-end">Completions</th>
					<th class="text-center">Steel Path</th>
					<th class="data-sort numeric-sort order-by-desc text-end">High Score</th>
					<th>Note</th>
				</tr>
			</thead>
			<tbody></tbody>
		</table>
	</div>
