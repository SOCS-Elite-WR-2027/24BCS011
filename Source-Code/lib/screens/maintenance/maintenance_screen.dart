import 'package:flutter/material.dart';

import '../../widgets/common/app_empty_state.dart';
import '../../widgets/common/responsive_layout.dart';

class MaintenanceScreen extends StatelessWidget {
  const MaintenanceScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Maintenance & Service')),
      body: const SafeArea(
        child: ResponsiveContainer(
          child: AppEmptyState(
            icon: Icons.build_rounded,
            title: 'Service Timeline Ready',
            message:
                'Track tyre rotations, wheel alignments, balancing, repairs, '
                'and replacement schedules once connected to the backend.',
          ),
        ),
      ),
    );
  }
}
