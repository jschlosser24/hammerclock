/*
 * Hammer & Clock – Proprietary Software
 * Copyright © 2026 Joe Schlosser. All rights reserved.
 *
 * This source code is the private, confidential property of Joe Schlosser.
 * Unauthorized copying, modification, distribution, use, or disclosure
 * of this file or any part of it, by any medium whatsoever, is strictly
 * prohibited except with express prior written permission.
 *
 * See the LICENSE file in the root directory for full terms.
 */

const {getDefaultConfig} = require("expo/metro-config");
const {withNativeWind} = require('nativewind/metro');

const config = getDefaultConfig(__dirname)

module.exports = withNativeWind(config, {input: './global.css'})