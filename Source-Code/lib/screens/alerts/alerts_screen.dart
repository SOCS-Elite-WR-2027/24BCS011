import 'package:flutter/material.dart';

import '../../widgets/common/app_empty_state.dart';
import '../../widgets/common/responsive_layout.dart';

class AlertsScreen extends StatelessWidget {
  const AlertsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Alerts & Reminders')),
      body: const SafeArea(
        child: ResponsiveContainer(
          child: AppEmptyState(
            icon: Icons.notifications_active_outlined,
            title: 'All Clear',
            message:
                'Firebase Cloud Messaging alerts and server-computed tyre '
                'safety reminders will appear here.',
          ),
        ),
      ),
    );
  }
}
