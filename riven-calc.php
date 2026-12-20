<!doctype html>
<html lang="en" data-bs-theme="dark">
<head>
	<title>Riven Calculator | browse.wf</title>
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH" crossorigin="anonymous">
	<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" integrity="sha384-XGjxtQfXaH2tnPFa9x+ruJTuLE3Aa6LhHSWRr1XeTyhezb4abCG4ccI5AkVDxqC+" crossorigin="anonymous">
	<link rel="icon" href="https://browse.wf/Lotus/Interface/Icons/Categories/GrimoireModIcon.png">
	<link rel="stylesheet" href="src/buttons.css">
	<link rel="stylesheet" href="src/riven-calc/riven-calc.css">
</head>
<body data-bs-theme="dark">
	<?php require "components/navbar.php"; ?>
	<div class="container p-3">
		<h2 class="mb-3">Riven Calculator</h2>
		<p>Every trait (positive and negative) on your Riven has a random multiplier between 0.9x and 1.1x (or -10% to +10%). This tool shows the range each trait can roll, and grades the values on a Riven you own.</p>
		<p class="text-body-secondary">Riven Dispositions were retired in Hotfix 44.1.3: every weapon now uses the same 1.2x multiplier, so only the kind of weapon matters.</p>
		<div class="row g-3 mb-4">
			<div class="col-md-6">
				<div class="card h-100">
					<h5 class="card-header">Weapon</h5>
					<div class="card-body">
						<label for="weapon-name" class="form-label">Weapon</label>
						<input class="form-control" placeholder="Enter name..." id="weapon-name" list="weapons-datalist" autocomplete="off" />
						<div class="mt-3">
							<label for="riven-class" class="form-label">or Riven type</label>
							<select class="form-select" id="riven-class"></select>
						</div>
					</div>
				</div>
			</div>
			<div class="col-md-6">
				<div class="card h-100">
					<h5 class="card-header">Stats</h5>
					<div class="card-body">
						<div class="mb-3 riven-rank-field">
							<div class="riven-rank-controls">
								<label for="rank" class="form-label mb-0">Rank</label>
								<button type="button" class="btn btn-outline-secondary control-button" data-riven-rank="min" aria-label="Minimum rank">Min</button>
								<input id="rank" type="range" class="form-range riven-rank-slider" min="0" max="8" step="1" value="8" />
								<button type="button" class="btn btn-outline-secondary control-button" data-riven-rank="max" aria-label="Maximum rank">Max</button>
								<div class="riven-rank-notches" aria-hidden="true">
									<?php for ($rankNotch = 0; $rankNotch <= 8; $rankNotch++): ?>
										<span><?= $rankNotch ?></span>
									<?php endfor; ?>
								</div>
							</div>
						</div>
						<div class="riven-layout-controls">
							<h6 id="positive-traits-heading" class="fw-normal mb-0 text-center">Buffs<span aria-hidden="true">*</span></h6>
							<h6 id="negative-traits-heading" class="fw-normal mb-0 text-center">Curses</h6>
							<div id="positive-traits" class="riven-layout-options" role="radiogroup" aria-labelledby="positive-traits-heading" aria-describedby="positive-traits-note">
								<input class="btn-check" type="radio" name="riven-buffs" id="riven-buffs-two" value="2" />
								<label class="btn btn-outline-primary" for="riven-buffs-two">2</label>
								<input class="btn-check" type="radio" name="riven-buffs" id="riven-buffs-three" value="3" checked />
								<label class="btn btn-outline-primary" for="riven-buffs-three">3</label>
							</div>
							<div id="negative-traits" class="riven-layout-options" role="radiogroup" aria-labelledby="negative-traits-heading">
								<input class="btn-check" type="radio" name="riven-curses" id="riven-curses-zero" value="0" />
								<label class="btn btn-outline-primary" for="riven-curses-zero">0</label>
								<input class="btn-check" type="radio" name="riven-curses" id="riven-curses-one" value="1" checked />
								<label class="btn btn-outline-primary" for="riven-curses-one">1</label>
							</div>
						</div>
						<p id="positive-traits-note" class="form-text mt-3 mb-0"><span aria-hidden="true">*</span> A spliced trait counts as one of the buffs.</p>
					</div>
				</div>
			</div>
		</div>
		<div class="row g-3">
			<div class="col-lg-6">
				<div class="card h-100" data-riven-card="buffs">
					<div class="card-header d-flex align-items-center justify-content-between gap-2">
						<h5 class="mb-0">Base buffs</h5>
						<button type="button" class="btn btn-sm btn-outline-secondary control-button riven-reset-all" data-riven-reset-all disabled aria-label="Reset all" title="Reset all"><i class="bi bi-arrow-counterclockwise me-1"></i>All</button>
					</div>
					<div class="card-body" data-riven-section="buffs" aria-busy="true">Loading...</div>
				</div>
			</div>
			<div class="col-lg-6">
				<div class="card h-100" data-riven-card="curses">
					<div class="card-header d-flex align-items-center justify-content-between gap-2">
						<h5 class="mb-0">Curses</h5>
						<button type="button" class="btn btn-sm btn-outline-secondary control-button riven-reset-all" data-riven-reset-all disabled aria-label="Reset all" title="Reset all"><i class="bi bi-arrow-counterclockwise me-1"></i>All</button>
					</div>
					<div class="card-body" data-riven-section="curses" aria-busy="true">Loading...</div>
				</div>
			</div>
			<div class="col-12 d-none d-lg-block">
				<div class="form-check form-switch mb-0">
					<input class="form-check-input" type="checkbox" role="switch" id="highlight-on-hover" checked />
					<label class="form-check-label" for="highlight-on-hover">Highlight spliced traits and recipes on hover</label>
				</div>
			</div>
			<div class="col-lg-6">
				<div class="card h-100" data-riven-card="spliced">
					<div class="card-header d-flex align-items-center justify-content-between gap-2">
						<h5 class="mb-0" aria-describedby="spliced-traits-note">Spliced traits<span aria-hidden="true">*</span></h5>
						<button type="button" class="btn btn-sm btn-outline-secondary control-button riven-reset-all" data-riven-reset-all disabled aria-label="Reset all" title="Reset all"><i class="bi bi-arrow-counterclockwise me-1"></i>All</button>
					</div>
					<div class="card-body">
						<div data-riven-section="spliced"></div>
						<p id="spliced-traits-note" class="form-text mt-3 mb-0"><span aria-hidden="true">*</span> A Riven can hold one spliced trait, which is always positive. Per the Warframe Wiki, a spliced trait keeps the higher roll of the two traits it was made from, so higher grades are more likely. <em>Think of it as making an ability check with advantage.</em></p>
					</div>
				</div>
			</div>
			<div class="col-lg-6">
				<div class="card h-100" data-riven-card="recipes">
					<div class="card-header d-flex align-items-center justify-content-between gap-2">
						<h5 class="mb-0">Splicer recipes</h5>
					</div>
					<div class="card-body">
						<table class="table table-sm table-borderless riven-recipes small align-middle mb-0" data-riven-section="recipes">
							<thead>
								<tr>
									<th scope="col">Trait 1</th>
									<th scope="col">Trait 2</th>
									<th scope="col">Spliced trait</th>
								</tr>
							</thead>
						</table>
					</div>
				</div>
			</div>
		</div>
	</div>
	<datalist id="weapons-datalist"></datalist>
	<?php require "components/commonjs.html"; ?>
	<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js" integrity="sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz" crossorigin="anonymous"></script>
	<script type="module" src="typestripped/src/riven-calc/main.js"></script>
</body>
</html>
