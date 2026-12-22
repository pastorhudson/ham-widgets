<?php
/**
 * Plugin Name:       Ham Widgets
 * Plugin URI:        https://github.com/pastorhudson/ham-widgets
 * Description:       Interactive ham radio widgets for the block editor: Smith chart, SWR, coax and matching calculators with sliders and live formulas. Add the "Smith Chart Interactive" block, or the [ham_widget] shortcode.
 * Version:           0.0.0-dev
 * Requires at least: 6.1
 * Requires PHP:      7.4
 * License:           MIT
 * License URI:       https://opensource.org/licenses/MIT
 * Text Domain:       ham-widgets
 * Update URI:        https://github.com/pastorhudson/ham-widgets
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'HAMW_VERSION', '0.0.0-dev' );
define( 'HAMW_FILE', __FILE__ );
define( 'HAMW_URL', plugin_dir_url( __FILE__ ) );

/**
 * The widgets, their labels and the starting values each one accepts.
 * Keys: attribute name => 'num' (a number) or a list of allowed words.
 */
function hamw_widgets() {
	return array(
		'explorer' => array(
			'label' => __( 'Impedance explorer (lessons 1, 2, 4, 5)', 'ham-widgets' ),
			'attrs' => array( 'r' => 'num', 'x' => 'num' ),
		),
		'swr'      => array(
			'label' => __( 'SWR, return loss and reflected power (lesson 5)', 'ham-widgets' ),
			'attrs' => array( 'swr' => 'num', 'power' => 'num' ),
		),
		'length'   => array(
			'label' => __( 'Element length estimate (lesson 3)', 'ham-widgets' ),
			'attrs' => array(
				'length'  => 'num',
				'fold'    => 'num',
				'ftarget' => 'num',
				'band'    => array( '160m', '80m', '40m', '30m', '20m', '17m', '15m', '12m', '10m', '6m' ),
			),
		),
		'sweep'    => array(
			'label' => __( 'Reading a 20 m sweep and bandwidth (lesson 6)', 'ham-widgets' ),
			'attrs' => array( 'f0' => 'num', 'r0' => 'num', 'sharpness' => 'num', 'limit' => array( '1.5', '2', '3' ), 'marker' => 'num' ),
		),
		'coax'     => array(
			'label' => __( 'Coax rotation and loss (lesson 7)', 'ham-widgets' ),
			'attrs' => array( 'r' => 'num', 'x' => 'num', 'length' => 'num', 'loss' => 'num', 'freq' => 'num', 'vf' => 'num' ),
		),
		'match'    => array(
			'label' => __( 'Matching components and L-network (lesson 8)', 'ham-widgets' ),
			'attrs' => array( 'mode' => array( 'series', 'lnet' ), 'freq' => 'num', 'r' => 'num', 'x' => 'num' ),
		),
		'qwt'      => array(
			'label' => __( 'Quarter-wave transformer (lessons 7, 8)', 'ham-widgets' ),
			'attrs' => array( 'load' => 'num', 'line' => 'num' ),
		),
	);
}

function hamw_register_assets() {
	wp_register_style( 'ham-widgets', HAMW_URL . 'assets/ham-widgets.css', array(), HAMW_VERSION );
	wp_register_script( 'ham-widgets', HAMW_URL . 'assets/ham-widgets.js', array(), HAMW_VERSION, true );
	wp_register_script(
		'ham-widgets-block',
		HAMW_URL . 'assets/block-editor.js',
		array( 'wp-blocks', 'wp-element', 'wp-components', 'wp-block-editor', 'wp-i18n' ),
		HAMW_VERSION,
		true
	);
	$choices = array();
	foreach ( hamw_widgets() as $key => $w ) {
		$choices[] = array( 'value' => $key, 'label' => $w['label'] );
	}
	wp_add_inline_script( 'ham-widgets-block', 'window.HAMW_WIDGETS = ' . wp_json_encode( $choices ) . ';', 'before' );
}
add_action( 'init', 'hamw_register_assets', 5 );

/**
 * Load the styles in the page head when a post uses a widget, so the card
 * doesn't flash unstyled before the footer styles arrive.
 */
function hamw_enqueue_early() {
	if ( ! is_singular() ) {
		return;
	}
	$post = get_post();
	if ( $post && ( has_shortcode( $post->post_content, 'ham_widget' ) || has_block( 'ham-widgets/smith-chart', $post ) ) ) {
		wp_enqueue_style( 'ham-widgets' );
	}
}
add_action( 'wp_enqueue_scripts', 'hamw_enqueue_early' );

/**
 * Build the placeholder that the script turns into a live widget.
 *
 * @param string $widget Widget key.
 * @param array  $atts   Starting values (only the ones the widget allows are kept).
 * @return string
 */
function hamw_render( $widget, $atts = array() ) {
	$widgets = hamw_widgets();
	$widget  = sanitize_key( (string) $widget );
	if ( ! isset( $widgets[ $widget ] ) ) {
		return '';
	}
	$cfg = array();
	foreach ( $widgets[ $widget ]['attrs'] as $name => $type ) {
		if ( ! isset( $atts[ $name ] ) || '' === $atts[ $name ] ) {
			continue;
		}
		$value = trim( (string) $atts[ $name ] );
		if ( 'num' === $type ) {
			if ( is_numeric( $value ) ) {
				$cfg[ $name ] = (float) $value;
			}
		} elseif ( in_array( $value, $type, true ) ) {
			$cfg[ $name ] = $value;
		}
	}
	if ( ! empty( $atts['title'] ) ) {
		$cfg['title'] = sanitize_text_field( (string) $atts['title'] );
	}

	wp_enqueue_style( 'ham-widgets' );
	wp_enqueue_script( 'ham-widgets' );

	return sprintf(
		'<div class="hamw" data-widget="%1$s" data-config="%2$s"><p class="hamw-loading">%3$s</p><noscript>%4$s</noscript></div>',
		esc_attr( $widget ),
		esc_attr( wp_json_encode( (object) $cfg ) ),
		esc_html__( 'Loading interactive chart…', 'ham-widgets' ),
		esc_html__( 'This interactive chart needs JavaScript.', 'ham-widgets' )
	);
}

/**
 * [ham_widget widget="coax" r="25" length="0.125"]
 */
function hamw_shortcode( $atts ) {
	$atts   = is_array( $atts ) ? $atts : array();
	$widget = isset( $atts['widget'] ) ? $atts['widget'] : 'explorer';
	return hamw_render( $widget, $atts );
}
add_shortcode( 'ham_widget', 'hamw_shortcode' );

require_once __DIR__ . '/includes/class-updater.php';
( new \HamWidgets\Updater( HAMW_FILE, HAMW_VERSION ) )->hooks();

function hamw_register_block() {
	register_block_type(
		'ham-widgets/smith-chart',
		array(
			'api_version'     => 2,
			'title'           => __( 'Smith Chart Interactive', 'ham-widgets' ),
			'category'        => 'widgets',
			'editor_script'   => 'ham-widgets-block',
			'attributes'      => array(
				'widget' => array(
					'type'    => 'string',
					'default' => 'explorer',
				),
				'title'  => array(
					'type'    => 'string',
					'default' => '',
				),
			),
			'supports'        => array( 'html' => false ),
			'render_callback' => function ( $attributes ) {
				$widget = isset( $attributes['widget'] ) ? $attributes['widget'] : 'explorer';
				$atts   = array();
				if ( ! empty( $attributes['title'] ) ) {
					$atts['title'] = $attributes['title'];
				}
				return hamw_render( $widget, $atts );
			},
		)
	);
}
add_action( 'init', 'hamw_register_block' );
