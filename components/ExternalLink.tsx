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

import {Link} from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import {Platform} from 'react-native';

export function ExternalLink(
    props: Omit<React.ComponentProps<typeof Link>, 'href'> & { href: string }
) {
    return (
        <Link
            target="_blank"
            {...props}
            // @ts-expect-error: External URLs are not typed.
            href={props.href}
            onPress={(e) => {
                if (Platform.OS !== 'web') {
                    // Prevent the default behavior of linking to the default browser on native.
                    e.preventDefault();
                    // Open the link in an in-app browser.
                    WebBrowser.openBrowserAsync(props.href as string);
                }
            }}
        />
    );
}
