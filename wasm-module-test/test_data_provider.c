typedef unsigned int uint32_t;

volatile uint32_t shared_counter = 100;

uint32_t provider_get_counter(void)
{
    return shared_counter;
}
