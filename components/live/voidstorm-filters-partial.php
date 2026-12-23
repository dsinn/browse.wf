<?php
require_once __DIR__ . '/fissure-filters-partial.php';

/**
 * Renders filter panel for Void Storms (Railjack) card
 *
 * @param string $keyPrefix Card name for localStorage keys (e.g., "rj-fissures")
 */
function renderVoidStormFilters(string $keyPrefix): void
{
	$tiers = [
		'VoidT1' => 'Lith',
		'VoidT2' => 'Meso',
		'VoidT3' => 'Neo',
		'VoidT4' => 'Axi',
	];

	$missionTypes = [
		'RailjackExterminate' => 'Exterminate',
		'Railjack' => 'Skirmish',
		'RailjackSpy' => 'Spy',
		'RailjackSurvival' => 'Survival',
		'RailjackVolatile' => 'Volatile',
	];
	renderFissureFilterPanel($keyPrefix, $tiers, $missionTypes);
}
