from memory import AetherMemory
from orchestrator import AetherOrchestrator

def main():
    print('Initializing AETHER Core system...')
    memory = AetherMemory()
    orchestrator = AetherOrchestrator(memory)
    
    print('AETHER Core is running successfully.')
    res = orchestrator.run_task('System health check and initialization.')
    print('Execution result:', res)

if __name__ == '__main__':
    main()