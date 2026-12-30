<?php
/**
 * Renders filter panel for Void Fissure cards (Normal and Steel Path)
 *
 * @param string $keyPrefix Card name for localStorage keys (e.g., "fissures", "sp-fissures")
 */
function renderFissureFilters(string $keyPrefix): void
{
	$tiers = [
		'VoidT1' => 'Lith',
		'VoidT2' => 'Meso',
		'VoidT3' => 'Neo',
		'VoidT4' => 'Axi',
		'VoidT5' => 'Requiem',
		'VoidT6' => 'Omnia',
	];

	$missionTypes = [
		'MT_ALCHEMY' => 'Alchemy',
		// Shouldn't be possible with fissures:
		// 'MT_ASSASSINATION' => 'Assassination',
		'MT_ASSAULT' => 'Assault',
		'MT_CAPTURE' => 'Capture',
		'MT_CONVOY_DEFENSE' => 'Convoy',
		'MT_DEFENSE' => 'Defense',
		'MT_ARTIFACT' => 'Disruption',
		'MT_ENGINEER_DEFENSE' => 'Engineer Defense',
		'MT_EXCAVATE' => 'Excavation',
		'MT_EXTERMINATION' => 'Exterminate',
		'MT_HARVEST' => 'Harvest',
		'MT_HIVE' => 'Hive',
		'MT_TERRITORY' => 'Interception',
		'MT_MOBILE_DEFENSE' => 'Mobile Defense',
		'MT_RESCUE' => 'Rescue',
		'MT_SABOTAGE' => 'Sabotage',
		'MT_SPY' => 'Spy',
		'MT_SURVIVAL' => 'Survival',
		'MT_VOID_CASCADE' => 'Void Cascade',
		'MT_CORRUPTION' => 'Void Flood',
	];
	renderFissureFilterPanel($keyPrefix, $tiers, $missionTypes);
}

function renderFissureFilterPanel(string $keyPrefix, array $tiers, array $missionTypes): void
{
?>
	<div class="card-filter-panel" id="<?= $keyPrefix ?>-filters" style="display:none">
		<div class="card-body py-2">
			<!-- Tier Group (visual grouping only) -->
			<h6 class="small fw-semibold border-bottom pb-1 mb-2">Tier</h6>
			<div class="filter-grid-vertical-tier">
				<?php foreach ($tiers as $value => $label): ?>
					<div class="form-check">
						<input class="form-check-input" type="checkbox"
						       id="filter-<?= $keyPrefix ?>-<?= $value ?>"
						       data-filter-type="<?= $value ?>"
						       checked>
						<label class="form-check-label" for="filter-<?= $keyPrefix ?>-<?= $value ?>">
							<?= $label ?>
						</label>
					</div>
				<?php endforeach; ?>
			</div>

			<!-- Mission Type Group (visual grouping only) -->
			<h6 class="small fw-semibold border-bottom pb-1 mb-2 mt-3">Mission Type</h6>
			<div class="filter-grid-vertical">
				<?php foreach ($missionTypes as $value => $label): ?>
					<div class="fissure-mission-filter">
						<button class="fissure-mission-toggle" type="button"
						        id="filter-<?= $keyPrefix ?>-<?= $value ?>" data-filter-type="<?= $value ?>"
						        aria-label="Display <?= $label ?>" aria-pressed="true" title="Disable display">
							<svg class="fissure-mission-toggle-icon" viewBox="0 0 18 18" aria-hidden="true">
								<text x="9" y="8" text-anchor="middle" dominant-baseline="central">👁️</text>
								<use href="src/assets/circle-and-slash.svg#circle-and-slash" width="18" height="18"/>
							</svg>
						</button>
						<button class="fissure-mission-toggle" type="button"
						        id="notify-<?= $keyPrefix ?>-<?= $value ?>" data-fissure-notification-toggle
						        aria-label="Notify for <?= $label ?>" aria-pressed="false" title="Enable notifications">
							<svg class="fissure-mission-toggle-icon" viewBox="0 0 18 18" aria-hidden="true">
								<text x="9" y="8" text-anchor="middle" dominant-baseline="central">🔔</text>
								<use href="src/assets/circle-and-slash.svg#circle-and-slash" width="18" height="18"/>
							</svg>
						</button>
						<span><?= $label ?></span>
					</div>
				<?php endforeach; ?>
			</div>
		</div>
	</div>
<?php
}
