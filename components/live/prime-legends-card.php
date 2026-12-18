<div class="card mb-3" id="prime-legends-card">
	<h5 class="card-header"><span data-collapse-toggle="prime-legends"></span> Varzia&nbsp;&middot; Prime Legends</h5>
	<p class="card-body mb-0" id="prime-legends-loading" role="status">Loading...</p>
	<p class="card-body mb-0 d-none" id="prime-legends-empty" role="status">No Prime Legends offerings available.</p>
	<div class="card-body d-none" id="prime-legends-body">
		<div class="d-flex gap-2 mb-2">
			<input id="prime-legends-search" class="form-control form-control-sm" placeholder="Search&hellip;" aria-label="Search offerings" autocomplete="off">
			<button type="button" class="btn btn-sm btn-outline-secondary invisible" id="prime-legends-clear" aria-label="Clear search"><i class="bi bi-x-lg"></i></button>
			<span id="prime-legends-reset-tooltip">
				<button type="button" class="btn btn-sm btn-outline-secondary control-button" id="prime-legends-reset" aria-label="Reset sorting by column" disabled><i class="bi bi-arrow-counterclockwise"></i></button>
			</span>
		</div>
		<div class="overflow-auto" style="height: 24rem">
			<table class="table table-sm table-hover table-borderless mb-0 table-sort">
				<thead class="sticky-top">
					<tr>
						<th scope="col"><span class="border-bottom border-white">Offering</span></th>
						<th scope="col" class="text-center text-nowrap numeric-sort" aria-label="Regal Aya cost">
							<span class="position-relative d-inline-block">
								<span id="prime-legends-discounts" class="has-tooltip position-absolute end-100 top-50 translate-middle-y me-1" tabindex="0" role="img" aria-label="Promotional discounts">ℹ️</span>
								<img id="regal-aya-icon" class="has-tooltip" width="24" height="24" alt="Cost">
							</span>
						</th>
					</tr>
				</thead>
				<tbody id="prime-legends-items"></tbody>
			</table>
		</div>
		<p id="prime-legends-no-results" class="mb-0" role="status" hidden>No matching offerings.</p>
	</div>
</div>
