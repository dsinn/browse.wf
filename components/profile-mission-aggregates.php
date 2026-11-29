<?php
// The aggregated stats of the Stats > Missions sub-tab of the profile page: completions by system, faction, etc.,
// one grouping at a time. `mission-aggregates.ts` fills in the rows and switches the grouping when a pill is clicked.
// The table is static so that table-sort-js picks it up when the page loads.
?>
<div id="mission-aggregates" class="mb-4 d-none">
	<h6 class="text-body-secondary">Completions by</h6>
	<ul id="mission-aggregate-nav" class="nav nav-pills mb-2">
		<li class="nav-item"><button type="button" class="nav-link active" aria-pressed="true" data-group="system">System</button></li>
		<li class="nav-item"><button type="button" class="nav-link" aria-pressed="false" data-group="faction">Faction</button></li>
		<li class="nav-item"><button type="button" class="nav-link" aria-pressed="false" data-group="missionType">Mission Type</button></li>
		<li class="nav-item"><button type="button" class="nav-link" aria-pressed="false" data-group="tileset">Tileset</button></li>
	</ul>
	<div class="table-responsive-lg"><table class="table table-hover table-sm table-sort w-auto">
		<thead>
			<tr>
				<th id="mission-aggregate-group">System</th>
				<th class="data-sort numeric-sort order-by-desc text-end">Completions</th>
				<th class="data-sort numeric-sort order-by-desc text-end">Share</th>
				<th class="data-sort numeric-sort order-by-desc text-end">Node Clears</th>
			</tr>
		</thead>
		<tbody id="mission-aggregate-rows"></tbody>
		<tfoot id="mission-aggregate-total" class="fw-bold"></tfoot>
	</table></div>
	<p id="mission-aggregate-note" class="text-body-secondary small d-none"></p>
</div>
